package com.worklify.application.common.exception;

import lombok.Getter;

/** Tính năng/hạn mức vượt quá gói hiện tại → HTTP 402, kèm gói tối thiểu cần nâng cấp. */
@Getter
public class PlanUpgradeRequiredException extends RuntimeException {
    private final String feature;
    private final String requiredTier;

    public PlanUpgradeRequiredException(String message, String feature, String requiredTier) {
        super(message);
        this.feature = feature;
        this.requiredTier = requiredTier;
    }
}
