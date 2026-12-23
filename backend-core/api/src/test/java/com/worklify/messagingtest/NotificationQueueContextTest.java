package com.worklify.messagingtest;

import com.worklify.application.common.mail.NotificationEmailDelivery;
import com.worklify.application.common.mail.NotificationMailer;
import com.worklify.application.common.port.EmailSenderPort;
import com.worklify.application.common.port.NotificationEmailQueuePort;
import com.worklify.infrastructure.config.MailAsyncConfig;
import com.worklify.infrastructure.messaging.NotificationQueueConfig;
import org.junit.jupiter.api.Test;
import org.springframework.amqp.core.Declarables;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.rabbit.connection.CachingConnectionFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.amqp.rabbit.listener.RabbitListenerEndpointRegistry;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.autoconfigure.amqp.RabbitAutoConfiguration;
import org.springframework.boot.autoconfigure.jackson.JacksonAutoConfiguration;
import org.springframework.boot.test.context.ConfigDataApplicationContextInitializer;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Import;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;

/**
 * Dựng phần hàng đợi email bằng Spring với application.yml thật, để cấu hình sai lộ ra ở CI thay vì lúc khởi động.
 * RabbitMQ trỏ vào cổng không ai nghe: đúng tình huống broker tắt, context vẫn phải lên và email vẫn phải gửi.
 */
class NotificationQueueContextTest {

    private final EmailSenderPort smtp = mock(EmailSenderPort.class);

    private final ApplicationContextRunner runner = new ApplicationContextRunner()
            .withInitializer(new ConfigDataApplicationContextInitializer())
            .withConfiguration(AutoConfigurations.of(JacksonAutoConfiguration.class, RabbitAutoConfiguration.class))
            .withBean(EmailSenderPort.class, () -> smtp)
            .withUserConfiguration(Beans.class)
            .withPropertyValues("spring.rabbitmq.host=127.0.0.1", "spring.rabbitmq.port=1");

    @Import({MailAsyncConfig.class, NotificationEmailDelivery.class, NotificationMailer.class, NotificationQueueConfig.class})
    static class Beans { }

    @Test
    void startsAndFallsBackWhenBrokerIsDown() {
        runner.withPropertyValues("worklify.notification-queue.enabled=true").run(context -> {
            assertThat(context).hasNotFailed().hasSingleBean(NotificationEmailQueuePort.class);
            assertThat(context.getBean(Declarables.class).getDeclarablesByType(Queue.class))
                    .extracting(Queue::getName)
                    .containsExactlyInAnyOrder("worklify.notification-email", "worklify.notification-email.dead",
                            "worklify.notification-email.retry-1", "worklify.notification-email.retry-2",
                            "worklify.notification-email.retry-3");
            assertThat(context.getBean(RabbitListenerEndpointRegistry.class).getListenerContainer("notification-email"))
                    .isNotNull();

            // Thiếu các thiết lập này thì mọi lần đẩy đều chờ hết giờ rồi gửi thẳng, hàng đợi không bao giờ được dùng
            CachingConnectionFactory connections = context.getBean(CachingConnectionFactory.class);
            assertThat(connections.isPublisherConfirms()).isTrue();
            assertThat(connections.isPublisherReturns()).isTrue();
            assertThat(connections.getRabbitConnectionFactory().getChannelRpcTimeout()).isEqualTo(5_000);
            assertThat(context.getBean(RabbitTemplate.class).isMandatoryFor(
                    new org.springframework.amqp.core.Message(new byte[0]))).isTrue();

            context.getBean(NotificationMailer.class).sendAfterCommit("a@x.test", "S", "B", "test");
            verify(smtp, timeout(10_000)).send("a@x.test", "S", "B");
        });
    }

    @Test
    void disabledFlagLeavesNoListener() {
        runner.withPropertyValues("worklify.notification-queue.enabled=false").run(context -> {
            assertThat(context).hasNotFailed().doesNotHaveBean(NotificationEmailQueuePort.class);
            assertThat(context.getBean(RabbitListenerEndpointRegistry.class).getListenerContainers()).isEmpty();

            context.getBean(NotificationMailer.class).sendAfterCommit("a@x.test", "S", "B", "test");
            verify(smtp, timeout(10_000)).send("a@x.test", "S", "B");
        });
    }
}
