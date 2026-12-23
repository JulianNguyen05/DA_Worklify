package com.worklify.infrastructure.messaging;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.worklify.application.common.mail.NotificationEmailDelivery;
import org.springframework.amqp.core.Declarables;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.rabbit.config.ContainerCustomizer;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.amqp.rabbit.listener.SimpleMessageListenerContainer;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.util.backoff.ExponentialBackOff;

import java.util.ArrayList;
import java.util.List;

/**
 * Hàng đợi email thông báo trên RabbitMQ (tắt bằng NOTIFICATION_QUEUE_ENABLED=false, khi đó không kết nối broker).
 * <pre>
 *   notification-email ──gửi lỗi──▶ notification-email.retry-N ──hết thời gian chờ──▶ notification-email
 *          └── hết số lần thử / message hỏng ──▶ notification-email.dead (nằm lại để xem và gửi lại bằng tay)
 * </pre>
 * Chờ giữa các lần thử bằng hàng đợi trong broker thay vì ngủ trong consumer: một email lỗi không chặn email khác,
 * và backend khởi động lại giữa chừng không mất lượt thử. Mỗi mức chờ một hàng đợi riêng vì RabbitMQ chỉ
 * cho message hết hạn khi nó ở đầu hàng.
 */
@Configuration
@ConditionalOnProperty(name = "worklify.notification-queue.enabled", havingValue = "true")
@EnableConfigurationProperties(NotificationQueueProperties.class)
public class NotificationQueueConfig {

    static final String QUEUE = "worklify.notification-email";
    static final String DEAD_QUEUE = QUEUE + ".dead";

    /** @param retry lần thử lại, đếm từ 1 */
    static String retryQueue(int retry) {
        return QUEUE + ".retry-" + retry;
    }

    @Bean
    Declarables notificationQueues(NotificationQueueProperties properties) {
        List<Queue> queues = new ArrayList<>();
        // Exchange "" (mặc định) chuyển message thẳng tới hàng đợi trùng tên routing key
        queues.add(QueueBuilder.durable(QUEUE).deadLetterExchange("").deadLetterRoutingKey(DEAD_QUEUE).build());
        queues.add(QueueBuilder.durable(DEAD_QUEUE).build());
        for (int retry = 1; retry <= properties.retryDelays().size(); retry++) {
            queues.add(QueueBuilder.durable(retryQueue(retry)).deadLetterExchange("").deadLetterRoutingKey(QUEUE).build());
        }
        return new Declarables(queues);
    }

    @Bean
    RabbitNotificationEmailQueue rabbitNotificationEmailQueue(RabbitTemplate rabbitTemplate, ObjectMapper objectMapper,
                                                              NotificationQueueProperties properties) {
        return new RabbitNotificationEmailQueue(rabbitTemplate, objectMapper, properties);
    }

    @Bean
    NotificationEmailConsumer notificationEmailConsumer(NotificationEmailDelivery delivery,
                                                        RabbitNotificationEmailQueue queue, ObjectMapper objectMapper) {
        return new NotificationEmailConsumer(delivery, queue, objectMapper);
    }

    @Bean
    ContainerCustomizer<SimpleMessageListenerContainer> notificationListenerCustomizer() {
        return container -> {
            // Sai tài khoản RabbitMQ: mặc định Spring dừng luôn cả ứng dụng, ở đây chỉ mất hàng đợi
            container.setPossibleAuthenticationFailureFatal(false);
            // Broker tắt: thử kết nối lại thưa dần (5 giây → 1 phút) để log không bị ngập
            ExponentialBackOff backOff = new ExponentialBackOff(5_000, 2);
            backOff.setMaxInterval(60_000);
            container.setRecoveryBackOff(backOff);
        };
    }
}
