package com.worklify.infrastructure.messaging;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.worklify.application.common.mail.NotificationEmail;
import com.worklify.application.common.mail.NotificationEmailDelivery;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.AmqpRejectAndDontRequeueException;
import org.springframework.amqp.ImmediateRequeueAmqpException;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.core.NestedExceptionUtils;

import java.io.IOException;
import java.time.Duration;

/**
 * Lấy email thông báo từ hàng đợi và gửi qua SMTP. Nhận {@link Message} thô thay vì để Spring chuyển đổi:
 * message hỏng được đưa vào hàng đợi lỗi mà không in nội dung (có email người nhận) ra log.
 */
@Slf4j
@RequiredArgsConstructor
class NotificationEmailConsumer {

    private static final int MAX_ERROR_LENGTH = 200;

    private final NotificationEmailDelivery delivery;
    private final RabbitNotificationEmailQueue queue;
    private final ObjectMapper objectMapper;

    @RabbitListener(id = "notification-email", queues = NotificationQueueConfig.QUEUE)
    void onMessage(Message message) {
        NotificationEmail email = parse(message);
        try {
            if (!delivery.deliver(email)) {
                log.info("Bỏ qua email thông báo giao trùng ({})", email);
            }
        } catch (RuntimeException e) {
            handleFailure(message, email, e);
        }
    }

    private void handleFailure(Message message, NotificationEmail email, RuntimeException failure) {
        int failures = failureCount(message) + 1;
        String error = describe(failure);
        Duration delay;
        try {
            delay = queue.retryLater(email, failures, error);
        } catch (RuntimeException e) {
            // Broker trục trặc đúng lúc này: trả message về để thử lại một lần; vẫn không được thì vào hàng đợi lỗi
            // (dead-letter của hàng đợi chính), không trả về mãi để khỏi lặp vô hạn
            if (!Boolean.TRUE.equals(message.getMessageProperties().getRedelivered())) {
                throw new ImmediateRequeueAmqpException("Không xếp lịch gửi lại được, trả về hàng đợi " + email, e);
            }
            throw new AmqpRejectAndDontRequeueException("Không xếp lịch gửi lại được email thông báo " + email, e);
        }
        if (delay != null) {
            log.warn("Gửi email thông báo lỗi lần {} ({}), thử lại sau {} giây: {}",
                    failures, email, delay.toSeconds(), error);
        } else {
            log.error("Gửi email thông báo lỗi {} lần ({}), chuyển vào {}: {}",
                    failures, email, NotificationQueueConfig.DEAD_QUEUE, error);
        }
    }

    private NotificationEmail parse(Message message) {
        NotificationEmail email;
        try {
            email = objectMapper.readValue(message.getBody(), NotificationEmail.class);
        } catch (IOException e) {
            // Không kèm exception gốc: message của Jackson trích một đoạn nội dung
            throw new AmqpRejectAndDontRequeueException("Message email thông báo không đọc được");
        }
        if (email == null || email.messageId() == null || email.to() == null) {
            throw new AmqpRejectAndDontRequeueException("Message email thông báo thiếu dữ liệu");
        }
        return email;
    }

    private static int failureCount(Message message) {
        Object value = message.getMessageProperties().getHeader(RabbitNotificationEmailQueue.FAILURES_HEADER);
        return value instanceof Number n ? n.intValue() : 0;
    }

    /** Nguyên nhân gốc, che địa chỉ email (SMTP hay nhắc lại người nhận trong câu báo lỗi). */
    static String describe(Throwable failure) {
        String text = NestedExceptionUtils.getMostSpecificCause(failure).toString()
                .replaceAll("[^\\s<>\"']+@[^\\s<>\"']+", "***")
                .replaceAll("\\s+", " ");
        return text.length() > MAX_ERROR_LENGTH ? text.substring(0, MAX_ERROR_LENGTH) : text;
    }
}
