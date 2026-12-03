package com.worklify.application.common.port;

/** Gửi email (SMTP). Dev dùng Mailpit trong Docker: xem email tại http://localhost:8025. */
public interface EmailSenderPort {

    /**
     * @throws com.worklify.application.common.exception.EmailDeliveryException khi không gửi được
     */
    void send(String to, String subject, String textBody);
}
