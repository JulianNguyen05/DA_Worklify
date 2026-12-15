package com.worklify.domain.subscription.model;

/** Hạng gói dịch vụ, xếp theo thứ tự tăng dần. */
public enum PlanTier {
    FREE,
    PRO,
    PREMIUM;

    public boolean isAtLeast(PlanTier other) {
        return this.ordinal() >= other.ordinal();
    }
}
