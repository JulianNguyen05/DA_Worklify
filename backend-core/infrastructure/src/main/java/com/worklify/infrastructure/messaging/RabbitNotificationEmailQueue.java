package com.worklify.infrastructure.messaging;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.worklify.application.common.mail.NotificationEmail;
import com.worklify.application.common.port.NotificationEmailQueuePort;
import lombok.RequiredArgsConstructor;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageBuilder;
import org.springframework.amqp.core.MessageBuilderSupport;
import org.springframework.amqp.core.MessageDeliveryMode;
import org.springframework.amqp.core.MessageProperties;
import org.springframework.amqp.rabbit.connection.CorrelationData;
import org.springframework.amqp.rabbit.core.RabbitTemplate;

import java.time.Duration;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

/**
 * Đẩy email thông báo vào RabbitMQ và chờ broker xác nhận đã lưu (publisher confirm). Cần
 * spring.rabbitmq.publisher-confirm-type=correlated, publisher-returns và template.mandatory (application.yml).
 */
@RequiredArgsConstructor
class RabbitNotificationEmailQueue implements NotificationEmailQueuePort {

    /** Số lần đã gửi lỗi của message đang nằm ở hàng đợi chính / hàng đợi chờ. */
    static final String FAILURES_HEADER = "x-worklify-failures";
    /** Lý do lỗi gần nhất, xem được trong giao diện quản trị. */
    static final String LAST_ERROR_HEADER = "x-worklify-last-error";

    private final RabbitTemplate rabbitTemplate;
    private final ObjectMapper objectMapper;
    private final NotificationQueueProperties properties;

    @Override
    public void enqueue(NotificationEmail email) {
        publish(NotificationQueueConfig.QUEUE, newMessage(email).build());
    }

    /**
     * Xếp lại email gửi lỗi: chờ thêm rồi thử tiếp, hoặc vào hàng đợi lỗi khi đã hết số lần thử.
     *
     * @param failures tổng số lần đã gửi lỗi, tính cả lần này
     * @return thời gian chờ trước lần thử kế tiếp, null khi email đã vào hàng đợi lỗi
     */
    Duration retryLater(NotificationEmail email, int failures, String error) {
        MessageBuilderSupport<Message> message = newMessage(email).setHeader(LAST_ERROR_HEADER, error);
        if (failures > properties.retryDelays().size()) {
            // Không kèm bộ đếm: chuyển message về hàng đợi chính bằng tay thì được thử lại đủ số lần
            publish(NotificationQueueConfig.DEAD_QUEUE, message.build());
            return null;
        }
        Duration delay = properties.retryDelays().get(failures - 1);
        publish(NotificationQueueConfig.retryQueue(failures), message
                .setHeader(FAILURES_HEADER, failures)
                .setExpiration(String.valueOf(delay.toMillis()))
                .build());
        return delay;
    }

    private MessageBuilderSupport<Message> newMessage(NotificationEmail email) {
        try {
            return MessageBuilder.withBody(objectMapper.writeValueAsBytes(email))
                    .setContentType(MessageProperties.CONTENT_TYPE_JSON)
                    .setDeliveryMode(MessageDeliveryMode.PERSISTENT)
                    .setMessageId(email.messageId());
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Không chuyển được email thông báo sang JSON", e);
        }
    }

    private void publish(String queue, Message message) {
        CorrelationData correlation = new CorrelationData(message.getMessageProperties().getMessageId());
        rabbitTemplate.send("", queue, message, correlation);
        CorrelationData.Confirm confirm;
        try {
            confirm = correlation.getFuture().get(properties.confirmTimeout().toMillis(), TimeUnit.MILLISECONDS);
        } catch (TimeoutException e) {
            throw new AmqpException("RabbitMQ không xác nhận kịp", e);
        } catch (ExecutionException e) {
            throw new AmqpException("RabbitMQ không xác nhận được message", e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new AmqpException("Bị ngắt khi chờ RabbitMQ xác nhận", e);
        }
        if (!confirm.isAck()) throw new AmqpException("RabbitMQ từ chối message: " + confirm.getReason());
        if (correlation.getReturned() != null) throw new AmqpException("Không có hàng đợi " + queue);
    }
}
