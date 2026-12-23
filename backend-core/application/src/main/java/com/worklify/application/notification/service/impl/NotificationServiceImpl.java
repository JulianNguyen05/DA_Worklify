package com.worklify.application.notification.service.impl;

import com.worklify.application.common.dto.PageResponse;
import com.worklify.application.notification.dto.NotificationResponse;
import com.worklify.application.notification.service.NotificationService;
import com.worklify.domain.common.DomainPage;
import com.worklify.domain.common.SearchPageable;
import com.worklify.domain.notification.model.Notification;
import com.worklify.domain.notification.repository.NotificationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class NotificationServiceImpl implements NotificationService {

    private final NotificationRepository notificationRepository;

    @Override
    @Transactional
    public void notifyUser(Long userId, String title, String message, String link) {
        notificationRepository.save(Notification.create(userId, title, message, link));
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<NotificationResponse> list(Long userId, int page, int size) {
        SearchPageable pageable = new SearchPageable(Math.max(page, 0), Math.min(Math.max(size, 1), 50));
        DomainPage<Notification> result = notificationRepository.findByUserId(userId, pageable);
        return PageResponse.<NotificationResponse>builder()
                .content(result.getContent().stream().map(NotificationServiceImpl::toResponse).toList())
                .totalElements(result.getTotalElements())
                .totalPages(result.getTotalPages())
                .pageNumber(pageable.getPageNumber())
                .pageSize(pageable.getPageSize())
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public long countUnread(Long userId) {
        return notificationRepository.countUnread(userId);
    }

    @Override
    @Transactional
    public void markRead(Long userId, Long notificationId) {
        notificationRepository.markRead(notificationId, userId, LocalDateTime.now());
    }

    @Override
    @Transactional
    public void markAllRead(Long userId) {
        notificationRepository.markAllRead(userId, LocalDateTime.now());
    }

    private static NotificationResponse toResponse(Notification n) {
        return new NotificationResponse(n.getId(), n.getTitle(), n.getMessage(), n.getLink(),
                n.getCreatedAt(), n.getReadAt() != null);
    }
}
