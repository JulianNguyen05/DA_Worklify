package com.worklify.domain.subscription.model;

import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class SubscriptionTest {

    private final LocalDateTime now = LocalDateTime.of(2026, 12, 14, 10, 0);

    @Test
    void newAccountIsFreeAndExpiredPlanFallsBackToFree() {
        Subscription s = Subscription.free(1L);
        assertThat(s.effectiveTier(now)).isEqualTo(PlanTier.FREE);
        s.activate(PlanTier.PRO, 1, now);
        assertThat(s.effectiveTier(now)).isEqualTo(PlanTier.PRO);
        assertThat(s.effectiveTier(now.plusMonths(1).plusMinutes(1))).isEqualTo(PlanTier.FREE);
    }

    @Test
    void buyingSameTierAddsMonthsUpgradeRestarts() {
        Subscription s = Subscription.free(1L);
        s.activate(PlanTier.PRO, 1, now);
        s.activate(PlanTier.PRO, 3, now.plusDays(10));
        assertThat(s.getExpiresAt()).isEqualTo(now.plusMonths(4));

        s.activate(PlanTier.PREMIUM, 1, now.plusDays(20));
        assertThat(s.getTier()).isEqualTo(PlanTier.PREMIUM);
        assertThat(s.getExpiresAt()).isEqualTo(now.plusDays(20).plusMonths(1));
    }

    @Test
    void cannotDowngradeWhileHigherPlanActive() {
        Subscription s = Subscription.free(1L);
        s.activate(PlanTier.PREMIUM, 1, now);
        assertThatThrownBy(() -> s.activate(PlanTier.PRO, 1, now.plusDays(1)))
                .isInstanceOf(IllegalStateException.class);
        // hết hạn rồi thì mua gói thấp hơn được
        s.activate(PlanTier.PRO, 1, now.plusMonths(2));
        assertThat(s.effectiveTier(now.plusMonths(2))).isEqualTo(PlanTier.PRO);
    }

    @Test
    void adminCanRevoke() {
        Subscription s = Subscription.free(1L);
        s.setByAdmin(PlanTier.PREMIUM, 12, now);
        assertThat(s.effectiveTier(now)).isEqualTo(PlanTier.PREMIUM);
        s.setByAdmin(PlanTier.FREE, 0, now);
        assertThat(s.effectiveTier(now)).isEqualTo(PlanTier.FREE);
        assertThat(s.getExpiresAt()).isNull();
    }

    @Test
    void transactionIsPaidOrCancelledOnlyOnce() {
        PaymentTransaction tx = PaymentTransaction.checkout(1L, PlanTier.PRO, 1, 49_000, "SIMULATED", now);
        tx.markPaid("SIM-1", now);
        assertThat(tx.getStatus()).isEqualTo(PaymentStatus.PAID);
        assertThatThrownBy(() -> tx.markPaid("SIM-2", now)).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(tx::cancel).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> PaymentTransaction.checkout(1L, PlanTier.FREE, 1, 0, "SIMULATED", now))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void giaHanCungGoiKhongTroiNgayCuoiThang() {
        LocalDateTime jan31 = LocalDateTime.of(2027, 1, 31, 10, 0);
        Subscription sub = Subscription.free(1L);
        sub.activate(PlanTier.PRO, 1, jan31);
        assertThat(sub.getExpiresAt()).isEqualTo(LocalDateTime.of(2027, 2, 28, 10, 0));

        sub.activate(PlanTier.PRO, 1, LocalDateTime.of(2027, 2, 10, 9, 0));
        assertThat(sub.getExpiresAt()).isEqualTo(LocalDateTime.of(2027, 3, 31, 10, 0));

        sub.setByAdmin(PlanTier.PRO, 1, LocalDateTime.of(2027, 3, 1, 9, 0));
        assertThat(sub.getExpiresAt()).isEqualTo(LocalDateTime.of(2027, 4, 30, 10, 0));
    }

    @Test
    void giaHanGiuNguyenNgayKhiKhongBiCat() {
        Subscription sub = Subscription.free(1L);
        sub.activate(PlanTier.PRO, 1, LocalDateTime.of(2027, 1, 15, 10, 0));
        sub.activate(PlanTier.PRO, 2, LocalDateTime.of(2027, 1, 20, 10, 0));
        assertThat(sub.getExpiresAt()).isEqualTo(LocalDateTime.of(2027, 4, 15, 10, 0));
    }

    @Test
    void donChoThanhToanQua30PhutKhongThanhToanDuoc() {
        LocalDateTime created = LocalDateTime.of(2027, 1, 10, 9, 0);
        PaymentTransaction tx = PaymentTransaction.checkout(1L, PlanTier.PRO, 1, 49_000, "SIMULATED", created);
        assertThat(tx.isExpired(created.plusMinutes(29))).isFalse();
        tx.ensurePayable(created.plusMinutes(29));

        assertThat(tx.isExpired(created.plusMinutes(31))).isTrue();
        assertThatThrownBy(() -> tx.markPaid("SIM-1", created.plusMinutes(31)))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("30 phút");
        assertThat(tx.getStatus()).isEqualTo(PaymentStatus.PENDING);
        tx.cancel(); // vẫn huỷ được
    }
}
