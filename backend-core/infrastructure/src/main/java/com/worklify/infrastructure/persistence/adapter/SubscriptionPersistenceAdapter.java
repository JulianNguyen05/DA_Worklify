package com.worklify.infrastructure.persistence.adapter;

import com.worklify.domain.subscription.model.FeatureUsage;
import com.worklify.domain.subscription.model.PaymentTransaction;
import com.worklify.domain.subscription.model.Subscription;
import com.worklify.domain.subscription.repository.FeatureUsageRepository;
import com.worklify.domain.subscription.repository.PaymentTransactionRepository;
import com.worklify.domain.subscription.repository.SubscriptionRepository;
import com.worklify.infrastructure.persistence.entity.FeatureUsageJpaEntity;
import com.worklify.infrastructure.persistence.entity.PaymentTransactionJpaEntity;
import com.worklify.infrastructure.persistence.entity.SubscriptionJpaEntity;
import com.worklify.infrastructure.persistence.repository.FeatureUsageJpaRepository;
import com.worklify.infrastructure.persistence.repository.PaymentTransactionJpaRepository;
import com.worklify.infrastructure.persistence.repository.SubscriptionJpaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Component;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

/** Adapter lưu gói dịch vụ, giao dịch và hạn mức sử dụng (map tay, các bảng đều nhỏ và phẳng). */
@Component
@RequiredArgsConstructor
public class SubscriptionPersistenceAdapter
        implements SubscriptionRepository, PaymentTransactionRepository, FeatureUsageRepository {

    private final SubscriptionJpaRepository subscriptions;
    private final PaymentTransactionJpaRepository transactions;
    private final FeatureUsageJpaRepository usages;

    // ---------- Subscription ----------

    @Override
    public Optional<Subscription> findByUserId(Long userId) {
        return subscriptions.findByUserId(userId).map(this::toDomain);
    }

    @Override
    public List<Subscription> findByUserIds(Collection<Long> userIds) {
        if (userIds == null || userIds.isEmpty()) return List.of();
        return subscriptions.findByUserIdIn(userIds).stream().map(this::toDomain).toList();
    }

    @Override
    public Subscription save(Subscription s) {
        SubscriptionJpaEntity saved = subscriptions.save(SubscriptionJpaEntity.builder()
                .id(s.getId()).userId(s.getUserId()).tier(s.getTier())
                .startedAt(s.getStartedAt()).expiresAt(s.getExpiresAt()).updatedAt(s.getUpdatedAt())
                .build());
        return toDomain(saved);
    }

    private Subscription toDomain(SubscriptionJpaEntity e) {
        return Subscription.restore(e.getId(), e.getUserId(), e.getTier(), e.getStartedAt(), e.getExpiresAt(), e.getUpdatedAt());
    }

    // ---------- PaymentTransaction ----------

    @Override
    public PaymentTransaction save(PaymentTransaction t) {
        PaymentTransactionJpaEntity saved = transactions.save(PaymentTransactionJpaEntity.builder()
                .id(t.getId()).userId(t.getUserId()).tier(t.getTier()).months(t.getMonths()).amount(t.getAmount())
                .status(t.getStatus()).provider(t.getProvider()).providerRef(t.getProviderRef())
                .createdAt(t.getCreatedAt()).paidAt(t.getPaidAt())
                .build());
        return toDomain(saved);
    }

    @Override
    public Optional<PaymentTransaction> findById(Long id) {
        return transactions.findById(id).map(this::toDomain);
    }

    @Override
    public List<PaymentTransaction> findByUserId(Long userId, int limit) {
        return transactions.findByUserIdOrderByCreatedAtDescIdDesc(userId, PageRequest.of(0, Math.max(1, limit)))
                .stream().map(this::toDomain).toList();
    }

    private PaymentTransaction toDomain(PaymentTransactionJpaEntity e) {
        return PaymentTransaction.restore(e.getId(), e.getUserId(), e.getTier(), e.getMonths(), e.getAmount(),
                e.getStatus(), e.getProvider(), e.getProviderRef(), e.getCreatedAt(), e.getPaidAt());
    }

    // ---------- FeatureUsage ----------

    @Override
    public Optional<FeatureUsage> find(Long userId, String feature, String period) {
        return usages.findByUserIdAndFeatureAndPeriod(userId, feature, period)
                .map(e -> FeatureUsage.restore(e.getId(), e.getUserId(), e.getFeature(), e.getPeriod(), e.getUsedCount()));
    }

    @Override
    public boolean tryConsume(Long userId, String feature, String period, int limit) {
        // Thường dòng của tháng đã có: một câu UPDATE có điều kiện là đủ (khoá X ngay, không deadlock).
        if (usages.incrementIfBelow(userId, feature, period, limit) == 1) return true;
        // 0 dòng: hoặc đã hết lượt, hoặc chưa có dòng của tháng này → tạo (nếu chưa có) rồi thử lại.
        usages.ensureRow(userId, feature, period);
        return usages.incrementIfBelow(userId, feature, period, limit) == 1;
    }

    @Override
    public void release(Long userId, String feature, String period) {
        usages.decrement(userId, feature, period);
    }
}
