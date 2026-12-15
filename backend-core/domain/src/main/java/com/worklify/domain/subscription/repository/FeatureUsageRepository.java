package com.worklify.domain.subscription.repository;

import com.worklify.domain.subscription.model.FeatureUsage;

import java.util.Optional;

public interface FeatureUsageRepository {
    Optional<FeatureUsage> find(Long userId, String feature, String period);

    /**
     * Giữ 1 lượt một cách nguyên tử: chỉ tăng khi used_count còn dưới limit (limit < 0 = không giới hạn).
     * Hai request đồng thời không thể cùng lấy lượt cuối. Trả false nếu đã hết lượt.
     */
    boolean tryConsume(Long userId, String feature, String period, int limit);

    /** Trả lại 1 lượt đã giữ (thao tác thất bại); không xuống dưới 0. */
    void release(Long userId, String feature, String period);
}
