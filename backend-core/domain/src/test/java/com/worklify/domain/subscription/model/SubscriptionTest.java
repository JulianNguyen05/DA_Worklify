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
}
