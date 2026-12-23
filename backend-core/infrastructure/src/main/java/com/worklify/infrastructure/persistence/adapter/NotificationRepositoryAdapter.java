package com.worklify.infrastructure.persistence.adapter;

import com.worklify.domain.common.DomainPage;
import com.worklify.domain.common.DomainPageable;
import com.worklify.domain.notification.model.Notification;
import com.worklify.domain.notification.repository.NotificationRepository;
import com.worklify.infrastructure.persistence.adapter.util.PaginationMapper;
import com.worklify.infrastructure.persistence.mapper.NotificationEntityMapper;
import com.worklify.infrastructure.persistence.repository.NotificationJpaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

@Component
@RequiredArgsConstructor
public class NotificationRepositoryAdapter implements NotificationRepository {
    private final NotificationJpaRepository jpaRepository;
    private final NotificationEntityMapper mapper;

    @Override
    public Notification save(Notification notification) {
        return mapper.toDomain(jpaRepository.save(mapper.toEntity(notification)));
    }

    @Override
    public DomainPage<Notification> findByUserId(Long userId, DomainPageable pageable) {
        return PaginationMapper.toDomainPage(
                jpaRepository.findByUserIdOrderByIdDesc(userId, PaginationMapper.toSpringPageable(pageable)), mapper::toDomain);
    }

    @Override
    public long countUnread(Long userId) {
        return jpaRepository.countByUserIdAndReadAtIsNull(userId);
    }

    @Override
    public void markRead(Long id, Long userId, LocalDateTime now) {
        jpaRepository.markRead(id, userId, now);
    }

    @Override
    public void markAllRead(Long userId, LocalDateTime now) {
        jpaRepository.markAllRead(userId, now);
    }
}
