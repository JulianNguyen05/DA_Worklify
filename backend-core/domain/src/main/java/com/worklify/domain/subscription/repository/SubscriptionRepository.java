package com.worklify.domain.subscription.repository;

import com.worklify.domain.subscription.model.Subscription;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface SubscriptionRepository {
    Optional<Subscription> findByUserId(Long userId);
    List<Subscription> findByUserIds(Collection<Long> userIds);
    Subscription save(Subscription subscription);
}
