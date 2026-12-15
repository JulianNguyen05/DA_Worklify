package com.worklify.domain.subscription.model;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.LocalDateTime;

/**
 * Gói đang dùng của một tài khoản (mỗi tài khoản tối đa 1 bản ghi). Gói hết hạn thì
 * {@link #effectiveTier(LocalDateTime)} trả về FREE, không cần job dọn dẹp.
 */
@Getter
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class Subscription {
    private Long id;
    private Long userId;
    private PlanTier tier;
    private LocalDateTime startedAt;
    private LocalDateTime expiresAt;
    private LocalDateTime updatedAt;

    public static Subscription free(Long userId) {
        return new Subscription(null, userId, PlanTier.FREE, null, null, null);
    }

    public static Subscription restore(Long id, Long userId, PlanTier tier, LocalDateTime startedAt,
                                       LocalDateTime expiresAt, LocalDateTime updatedAt) {
        return new Subscription(id, userId, tier, startedAt, expiresAt, updatedAt);
    }

    /** Gói thực tế tại thời điểm now (hết hạn → FREE). */
    public PlanTier effectiveTier(LocalDateTime now) {
        if (tier == null || tier == PlanTier.FREE || expiresAt == null || !expiresAt.isAfter(now)) {
            return PlanTier.FREE;
        }
        return tier;
    }

    /**
     * Kích hoạt gói sau khi thanh toán:
     * - cùng hạng và còn hạn → cộng dồn thêm số tháng;
     * - đang FREE/hết hạn hoặc lên hạng cao hơn → tính lại từ now;
     * - xuống hạng thấp hơn khi gói cao hơn còn hạn → không cho (409).
     */
    public void activate(PlanTier newTier, int months, LocalDateTime now) {
        if (newTier == null || newTier == PlanTier.FREE) {
            throw new IllegalArgumentException("Gói kích hoạt phải là PRO hoặc PREMIUM.");
        }
        if (months <= 0) {
            throw new IllegalArgumentException("Số tháng phải lớn hơn 0.");
        }
        PlanTier current = effectiveTier(now);
        ensureCanBuy(newTier, now);
        if (current == newTier) {
            this.expiresAt = this.expiresAt.plusMonths(months);
        } else {
            this.tier = newTier;
            this.startedAt = now;
            this.expiresAt = now.plusMonths(months);
        }
        this.updatedAt = now;
    }

    /** Không cho mua gói thấp hơn khi gói cao hơn còn hạn. */
    public void ensureCanBuy(PlanTier newTier, LocalDateTime now) {
        PlanTier current = effectiveTier(now);
        if (current != PlanTier.FREE && !newTier.isAtLeast(current)) {
            throw new IllegalStateException("Bạn đang dùng gói " + current + " còn hạn, không thể mua gói thấp hơn.");
        }
    }

    /** Admin cấp gói (ghi đè, không cộng dồn) hoặc thu hồi khi newTier = FREE. */
    public void setByAdmin(PlanTier newTier, int months, LocalDateTime now) {
        if (newTier == null || newTier == PlanTier.FREE) {
            this.tier = PlanTier.FREE;
            this.expiresAt = null;
            this.startedAt = null;
        } else {
            if (months <= 0) {
                throw new IllegalArgumentException("Số tháng phải lớn hơn 0.");
            }
            this.tier = newTier;
            this.startedAt = now;
            this.expiresAt = now.plusMonths(months);
        }
        this.updatedAt = now;
    }
}
