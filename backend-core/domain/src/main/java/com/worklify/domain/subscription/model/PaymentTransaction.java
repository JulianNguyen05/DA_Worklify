package com.worklify.domain.subscription.model;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.Duration;
import java.time.LocalDateTime;

/** Một lần mua gói. Tạo ở PENDING khi bắt đầu thanh toán, chuyển PAID/CANCELLED đúng một lần. */
@Getter
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class PaymentTransaction {
    private Long id;
    private Long userId;
    private PlanTier tier;
    private int months;
    private long amount;
    private PaymentStatus status;
    private String provider;
    private String providerRef;
    private LocalDateTime createdAt;
    private LocalDateTime paidAt;

    public static PaymentTransaction checkout(Long userId, PlanTier tier, int months, long amount,
                                              String provider, LocalDateTime now) {
        if (userId == null) throw new IllegalArgumentException("Thiếu người mua.");
        if (tier == null || tier == PlanTier.FREE) throw new IllegalArgumentException("Chỉ mua được gói PRO hoặc PREMIUM.");
        if (months <= 0) throw new IllegalArgumentException("Số tháng phải lớn hơn 0.");
        if (amount < 0) throw new IllegalArgumentException("Số tiền không hợp lệ.");
        return new PaymentTransaction(null, userId, tier, months, amount, PaymentStatus.PENDING,
                provider, null, now, null);
    }

    public static PaymentTransaction restore(Long id, Long userId, PlanTier tier, int months, long amount,
                                             PaymentStatus status, String provider, String providerRef,
                                             LocalDateTime createdAt, LocalDateTime paidAt) {
        return new PaymentTransaction(id, userId, tier, months, amount, status, provider, providerRef, createdAt, paidAt);
    }

    /** Đơn chờ thanh toán chỉ dùng được trong khoảng này; quá hạn thì tạo đơn mới (giá tính lại theo bảng giá hiện tại). */
    public static final Duration CHECKOUT_TTL = Duration.ofMinutes(30);

    /** Đơn còn chờ thanh toán nhưng đã quá {@link #CHECKOUT_TTL} kể từ lúc tạo. */
    public boolean isExpired(LocalDateTime now) {
        return status == PaymentStatus.PENDING && createdAt != null && createdAt.plus(CHECKOUT_TTL).isBefore(now);
    }

    /** Kiểm tra trước khi gọi cổng thanh toán: còn chờ thanh toán và chưa quá hạn. */
    public void ensurePayable(LocalDateTime now) {
        if (status != PaymentStatus.PENDING) {
            throw new IllegalStateException("Giao dịch không còn ở trạng thái chờ thanh toán.");
        }
        if (isExpired(now)) {
            throw new IllegalStateException("Đơn thanh toán đã quá " + CHECKOUT_TTL.toMinutes()
                    + " phút. Vui lòng chọn gói và tạo đơn mới.");
        }
    }

    public void markPaid(String providerRef, LocalDateTime now) {
        ensurePayable(now);
        this.status = PaymentStatus.PAID;
        this.providerRef = providerRef;
        this.paidAt = now;
    }

    public void cancel() {
        if (status != PaymentStatus.PENDING) {
            throw new IllegalStateException("Chỉ huỷ được giao dịch đang chờ thanh toán.");
        }
        this.status = PaymentStatus.CANCELLED;
    }
}
