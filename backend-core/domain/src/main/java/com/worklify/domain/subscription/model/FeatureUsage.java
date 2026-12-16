package com.worklify.domain.subscription.model;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;

/** Số lần đã dùng một tính năng có hạn mức theo tháng (period dạng "2026-12"). */
@Getter
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class FeatureUsage {
    private Long id;
    private Long userId;
    private String feature;
    private String period;
    private int usedCount;

    public static FeatureUsage restore(Long id, Long userId, String feature, String period, int usedCount) {
        return new FeatureUsage(id, userId, feature, period, usedCount);
    }
}
