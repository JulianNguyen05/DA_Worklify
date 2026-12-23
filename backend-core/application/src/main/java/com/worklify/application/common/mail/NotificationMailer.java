package com.worklify.application.common.mail;

import com.worklify.application.common.port.EmailSenderPort;
import com.worklify.application.common.port.NotificationEmailQueuePort;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.Optional;
import java.util.concurrent.Executor;
import java.util.concurrent.RejectedExecutionException;

/**
 * Email thông báo (kết quả kiểm duyệt, trạng thái đơn...): chỉ gửi sau khi transaction commit
 * (không báo một thay đổi bị rollback), qua hàng đợi {@link NotificationEmailQueuePort} để SMTP lỗi thì còn thử lại.
 * Việc đẩy vào hàng đợi chạy trên luồng riêng {@code mailTaskExecutor}, nên broker tắt hay treo không làm chậm
 * request. Hàng đợi bị tắt hoặc không nhận được thì gửi thẳng qua SMTP một lần, lỗi chỉ ghi log: dữ liệu đã lưu,
 * người dùng vẫn thấy trên giao diện.
 * Email bắt buộc phải tới (mã MFA, đặt lại mật khẩu) vẫn gọi thẳng {@link EmailSenderPort}.
 */
@Slf4j
@Component
public class NotificationMailer {

    private final NotificationEmailDelivery delivery;
    private final Optional<NotificationEmailQueuePort> queue;
    private final Executor executor;

    public NotificationMailer(NotificationEmailDelivery delivery, Optional<NotificationEmailQueuePort> queue,
                              @Qualifier("mailTaskExecutor") Executor executor) {
        this.delivery = delivery;
        this.queue = queue;
        this.executor = executor;
    }

    /** Gửi ngay trên luồng gọi, không qua hàng đợi; dùng trong unit test. */
    public static NotificationMailer direct(EmailSenderPort emailSenderPort) {
        return new NotificationMailer(new NotificationEmailDelivery(emailSenderPort), Optional.empty(), Runnable::run);
    }

    /** @param context mô tả ngắn để ghi log khi lỗi, ví dụ "applicationId=12" */
    public void sendAfterCommit(String to, String subject, String body, String context) {
        if (to == null || to.isBlank()) return;
        NotificationEmail email = NotificationEmail.of(to, subject, body, context);
        Runnable dispatch = () -> {
            try {
                executor.execute(() -> enqueueOrSend(email));
            } catch (RejectedExecutionException e) {
                log.warn("Quá nhiều email đang chờ, bỏ email thông báo ({})", context);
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

    private void enqueueOrSend(NotificationEmail email) {
        if (queue.isPresent()) {
            try {
                queue.get().enqueue(email);
                return;
            } catch (RuntimeException e) {
                log.warn("Hàng đợi không nhận email thông báo ({}), gửi thẳng: {}", email.context(), e.toString());
            }
        }
        try {
            delivery.deliver(email);
        } catch (RuntimeException e) {
            log.warn("Không gửi được email thông báo ({})", email.context(), e);
        }
    }
}
