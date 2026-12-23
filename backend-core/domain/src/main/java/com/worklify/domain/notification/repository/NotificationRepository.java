package com.worklify.domain.notification.repository;

import com.worklify.domain.common.DomainPage;
import com.worklify.domain.common.DomainPageable;
import com.worklify.domain.notification.model.Notification;

import java.time.LocalDateTime;

public interface NotificationRepository {
    Notification save(Notification notification);

    /** Mới nhất trước. */
    DomainPage<Notification> findByUserId(Long userId, DomainPageable pageable);

    long countUnread(Long userId);

    /** Chỉ đánh dấu khi thông báo thuộc về người dùng này; của người khác thì không đổi gì. */
    void markRead(Long id, Long userId, LocalDateTime now);

    void markAllRead(Long userId, LocalDateTime now);
}
