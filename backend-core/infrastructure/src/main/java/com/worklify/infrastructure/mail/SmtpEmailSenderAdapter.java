package com.worklify.infrastructure.mail;

import com.worklify.application.common.exception.EmailDeliveryException;
import com.worklify.application.common.port.EmailSenderPort;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;

/**
 * Gửi email qua SMTP (cấu hình spring.mail.*). Dev: Mailpit trong backend-core/docker-compose.yml
 * nhận mọi email ở cổng 1025, xem tại http://localhost:8025 — không gửi ra ngoài Internet.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class SmtpEmailSenderAdapter implements EmailSenderPort {

    private final JavaMailSender mailSender;

    @Value("${worklify.mail.from:Worklify <no-reply@worklify.local>}")
    private String from;

    @Override
    public void send(String to, String subject, String textBody) {
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, false, StandardCharsets.UTF_8.name());
            helper.setFrom(from);
            helper.setTo(to);
            helper.setSubject(subject);
            helper.setText(textBody, false);
            mailSender.send(message);
            log.info("Đã gửi email \"{}\"", subject.replaceAll("[0-9]{6}", "******"));
        } catch (MailException | MessagingException e) {
            throw new EmailDeliveryException("Không gửi được email lúc này, vui lòng thử lại sau.", e);
        }
    }
}
