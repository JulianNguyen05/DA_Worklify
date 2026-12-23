package com.worklify.application.common.mail;

import java.util.UUID;

/**
 * Một email thông báo đang chờ gửi.
 *
 * @param messageId mã duy nhất, dùng để không gửi hai lần khi hàng đợi giao trùng message
 * @param context   mô tả ngắn không chứa thông tin cá nhân, dùng để ghi log (ví dụ "applicationId=12")
 */
public record NotificationEmail(String messageId, String to, String subject, String body, String context) {

    public static NotificationEmail of(String to, String subject, String body, String context) {
        return new NotificationEmail(UUID.randomUUID().toString(), to, subject, body, context);
    }

    /** Không in người nhận, tiêu đề và nội dung để chúng không lọt vào log. */
    @Override
    public String toString() {
        return "NotificationEmail[messageId=" + messageId + ", context=" + context + "]";
    }
}
