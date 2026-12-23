package com.worklify.application.notification.service;

import com.worklify.application.common.dto.PageResponse;
import com.worklify.application.notification.dto.NotificationResponse;

public interface NotificationService {
    /**
     * Tạo thông báo trong ứng dụng. Gọi trong transaction của nghiệp vụ: nghiệp vụ bị rollback thì
     * thông báo cũng không được lưu.
     */
    void notifyUser(Long userId, String title, String message, String link);

    PageResponse<NotificationResponse> list(Long userId, int page, int size);

    long countUnread(Long userId);

    void markRead(Long userId, Long notificationId);

    void markAllRead(Long userId);
}
