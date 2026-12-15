package com.worklify.application.common.mail;

import com.worklify.application.common.port.EmailSenderPort;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.concurrent.Executor;
import java.util.concurrent.RejectedExecutionException;

/**
 * Email thông báo (kết quả kiểm duyệt, trạng thái đơn...): chỉ gửi sau khi transaction commit
 * (không báo một thay đổi bị rollback) và chạy trên luồng riêng {@code mailTaskExecutor}, nên request
 * và transaction DB không phải chờ SMTP. Lỗi gửi chỉ ghi log: dữ liệu đã lưu, người dùng vẫn thấy trên giao diện.
 * Email bắt buộc phải tới (mã MFA, đặt lại mật khẩu) vẫn gọi thẳng {@link EmailSenderPort}.
 */
@Slf4j
@Component
public class NotificationMailer {

    private final EmailSenderPort emailSenderPort;
    private final Executor executor;

    public NotificationMailer(EmailSenderPort emailSenderPort, @Qualifier("mailTaskExecutor") Executor executor) {
        this.emailSenderPort = emailSenderPort;
        this.executor = executor;
    }

    /** Gửi ngay trên luồng gọi; dùng trong unit test. */
    public static NotificationMailer direct(EmailSenderPort emailSenderPort) {
        return new NotificationMailer(emailSenderPort, Runnable::run);
    }

    /** @param context mô tả ngắn để ghi log khi lỗi, ví dụ "applicationId=12" */
    public void sendAfterCommit(String to, String subject, String body, String context) {
        if (to == null || to.isBlank()) return;
        Runnable send = () -> {
            try {
                emailSenderPort.send(to, subject, body);
            } catch (RuntimeException e) {
                log.warn("Không gửi được email thông báo ({})", context, e);
            }
        };
        Runnable dispatch = () -> {
            try {
                executor.execute(send);
            } catch (RejectedExecutionException e) {
                log.warn("Hàng đợi email đầy, bỏ email thông báo ({})", context);
            }
        };
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    dispatch.run();
                }
            });
        } else {
            dispatch.run();
        }
    }
}
