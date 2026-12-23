package com.worklify.application.common.port;

import com.worklify.application.common.mail.NotificationEmail;

/**
 * Hàng đợi email thông báo. Không có bean nào cài đặt khi hàng đợi bị tắt bằng cấu hình;
 * khi đó {@link com.worklify.application.common.mail.NotificationMailer} gửi thẳng.
 */
public interface NotificationEmailQueuePort {

    /**
     * Trả về bình thường nghĩa là hàng đợi đã nhận và lưu email.
     *
     * @throws RuntimeException khi không chắc hàng đợi đã nhận (mất kết nối, quá thời gian chờ xác nhận...)
     */
    void enqueue(NotificationEmail email);
}
