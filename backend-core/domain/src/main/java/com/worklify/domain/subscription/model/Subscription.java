package com.worklify.domain.subscription.model;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.Duration;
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
     * - đang FREE/hết hạn hoặc lên hạng cao hơn → tính lại từ now, cộng thêm {@code carryOver}
     *   (thời gian còn lại của gói cũ đã quy đổi sang gói mới, xem {@link #remaining(LocalDateTime)});
     * - xuống hạng thấp hơn khi gói cao hơn còn hạn → không cho (409).
     */
    public void activate(PlanTier newTier, int months, LocalDateTime now, Duration carryOver) {
        if (newTier == null || newTier == PlanTier.FREE) {
            throw new IllegalArgumentException("Gói kích hoạt phải là PRO hoặc PREMIUM.");
        }
        if (months <= 0) {
            throw new IllegalArgumentException("Số tháng phải lớn hơn 0.");
        }
        PlanTier current = effectiveTier(now);
        ensureCanBuy(newTier, now);
        if (current == newTier) {
            this.expiresAt = extendKeepingDay(months);
        } else {
            this.tier = newTier;
            this.startedAt = now;
            this.expiresAt = now.plusMonths(months).plus(positive(carryOver));
        }
        this.updatedAt = now;
    }

    public void activate(PlanTier newTier, int months, LocalDateTime now) {
        activate(newTier, months, now, Duration.ZERO);
    }

    /** Thời gian còn lại của gói trả phí đang hiệu lực (FREE hoặc hết hạn → 0). */
    public Duration remaining(LocalDateTime now) {
        if (effectiveTier(now) == PlanTier.FREE) {
            return Duration.ZERO;
        }
        return Duration.between(now, expiresAt);
    }

    /** Không cho mua gói thấp hơn khi gói cao hơn còn hạn. */
    public void ensureCanBuy(PlanTier newTier, LocalDateTime now) {
        PlanTier current = effectiveTier(now);
        if (current != PlanTier.FREE && !newTier.isAtLeast(current)) {
            throw new IllegalStateException("Bạn đang dùng gói " + current + " còn hạn, không thể mua gói thấp hơn.");
        }
    }

    /**
     * Admin cấp gói hoặc thu hồi (newTier = FREE):
     * - cùng hạng đang còn hạn → cộng dồn, không làm mất thời gian người dùng đã trả;
     * - hạng khác → tính lại từ now, cộng thêm {@code carryOver} (service chỉ truyền khi lên hạng).
     */
    public void setByAdmin(PlanTier newTier, int months, LocalDateTime now, Duration carryOver) {
        if (newTier == null || newTier == PlanTier.FREE) {
            this.tier = PlanTier.FREE;
            this.expiresAt = null;
            this.startedAt = null;
        } else {
            if (months <= 0) {
                throw new IllegalArgumentException("Số tháng phải lớn hơn 0.");
            }
            if (effectiveTier(now) == newTier) {
                this.expiresAt = extendKeepingDay(months);
            } else {
                this.tier = newTier;
                this.startedAt = now;
                this.expiresAt = now.plusMonths(months).plus(positive(carryOver));
            }
        }
        this.updatedAt = now;
    }

    public void setByAdmin(PlanTier newTier, int months, LocalDateTime now) {
        setByAdmin(newTier, months, now, Duration.ZERO);
    }

    /**
     * Cộng dồn tháng mà không trôi ngày: gói mua ngày 31/01 hết hạn 28/02 (tháng 2 không có ngày 31),
     * gia hạn thêm 1 tháng phải tới 31/03 chứ không phải 28/03. Chỉ khôi phục ngày gốc (ngày bắt đầu gói)
     * khi hạn hiện tại đang nằm ở ngày cuối tháng, tức là đã bị cắt bớt vì tháng ngắn.
     */
    private LocalDateTime extendKeepingDay(int months) {
        LocalDateTime next = this.expiresAt.plusMonths(months);
        if (this.startedAt == null) {
            return next;
        }
        int anchorDay = this.startedAt.getDayOfMonth();
        boolean wasClamped = this.expiresAt.getDayOfMonth() == this.expiresAt.toLocalDate().lengthOfMonth()
                && anchorDay > this.expiresAt.getDayOfMonth();
        if (!wasClamped) {
            return next;
        }
        return next.withDayOfMonth(Math.min(anchorDay, next.toLocalDate().lengthOfMonth()));
    }

    private static Duration positive(Duration d) {
        return d == null || d.isNegative() ? Duration.ZERO : d;
    }
}
