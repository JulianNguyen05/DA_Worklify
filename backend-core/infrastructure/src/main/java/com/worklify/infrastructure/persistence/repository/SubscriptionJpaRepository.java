package com.worklify.infrastructure.persistence.repository;

import com.worklify.infrastructure.persistence.entity.SubscriptionJpaEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface SubscriptionJpaRepository extends JpaRepository<SubscriptionJpaEntity, Long> {
    Optional<SubscriptionJpaEntity> findByUserId(Long userId);
    List<SubscriptionJpaEntity> findByUserIdIn(Collection<Long> userIds);
}
