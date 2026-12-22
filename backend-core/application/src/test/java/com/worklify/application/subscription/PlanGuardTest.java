package com.worklify.application.subscription;

import com.worklify.application.common.exception.PlanUpgradeRequiredException;
import com.worklify.domain.auth.model.Role;
import com.worklify.domain.subscription.model.PlanTier;
import com.worklify.domain.subscription.model.Subscription;
import com.worklify.domain.subscription.repository.FeatureUsageRepository;
import com.worklify.domain.subscription.repository.SubscriptionRepository;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class PlanGuardTest {

    private final SubscriptionRepository subs = mock(SubscriptionRepository.class);
    private final FeatureUsageRepository usages = mock(FeatureUsageRepository.class);
    private final PlanGuard guard = new PlanGuard(subs, usages);

    private void userHas(PlanTier tier) {
        Subscription s = Subscription.free(5L);
        if (tier != PlanTier.FREE) s.activate(tier, 1, LocalDateTime.now());
        when(subs.findByUserId(5L)).thenReturn(Optional.of(s));
    }

    @Test
    void freeEmployerLimitedToTwoOpenJobsAndToldToBuyPro() {
        when(subs.findByUserId(5L)).thenReturn(Optional.empty());
        assertThatCode(() -> guard.requireRoomFor(5L, PlanFeature.OPEN_JOB_LIMIT, 1)).doesNotThrowAnyException();
        assertThatThrownBy(() -> guard.requireRoomFor(5L, PlanFeature.OPEN_JOB_LIMIT, 2))
                .isInstanceOf(PlanUpgradeRequiredException.class)
                .satisfies(e -> assertThat(((PlanUpgradeRequiredException) e).getRequiredTier()).isEqualTo("PRO"));
    }

    @Test
    void premiumIsUnlimited() {
        userHas(PlanTier.PREMIUM);
        assertThatCode(() -> guard.requireRoomFor(5L, PlanFeature.OPEN_JOB_LIMIT, 10_000)).doesNotThrowAnyException();
    }

    @Test
    void candidateSearchNeedsPremiumEvenForPro() {
        userHas(PlanTier.PRO);
        assertThatThrownBy(() -> guard.requireFeature(5L, PlanFeature.CANDIDATE_SEARCH))
                .isInstanceOf(PlanUpgradeRequiredException.class)
                .satisfies(e -> assertThat(((PlanUpgradeRequiredException) e).getRequiredTier()).isEqualTo("PREMIUM"));
        assertThatCode(() -> guard.requireFeature(5L, PlanFeature.AI_RANKING)).doesNotThrowAnyException();
    }

    @Test
    void freeCandidateReservesAdviceAgainstLimitOfThree() {
        when(subs.findByUserId(5L)).thenReturn(Optional.empty());
        when(usages.tryConsume(eq(5L), eq("AI_ADVICE_PER_MONTH"), any(), eq(3))).thenReturn(true);
        assertThatCode(() -> guard.reserveMonthlyUse(5L, PlanFeature.AI_ADVICE_PER_MONTH)).doesNotThrowAnyException();
        verify(usages).tryConsume(5L, "AI_ADVICE_PER_MONTH", PlanGuard.currentPeriod(), 3);
    }

    @Test
    void exhaustedQuotaAsksForPro() {
        when(subs.findByUserId(5L)).thenReturn(Optional.empty());
        when(usages.tryConsume(eq(5L), any(), any(), anyInt())).thenReturn(false);
        assertThatThrownBy(() -> guard.reserveMonthlyUse(5L, PlanFeature.AI_ADVICE_PER_MONTH))
                .isInstanceOf(PlanUpgradeRequiredException.class)
                .satisfies(e -> assertThat(((PlanUpgradeRequiredException) e).getRequiredTier()).isEqualTo("PRO"));
    }

    @Test
    void premiumReservesWithUnlimitedMarker() {
        userHas(PlanTier.PREMIUM);
        when(usages.tryConsume(eq(5L), any(), any(), anyInt())).thenReturn(true);
        guard.reserveMonthlyUse(5L, PlanFeature.AI_ADVICE_PER_MONTH);
        verify(usages).tryConsume(5L, "AI_ADVICE_PER_MONTH", PlanGuard.currentPeriod(), PlanCatalog.UNLIMITED);
    }

    @Test
    void traLuotDungKyDaGiuDuThaoTacKeoDaiSangThangSau() {
        // Giữ lượt lúc 23:59 ngày 31/12, thao tác lỗi sau 0:00 ngày 01/01: phải trả về kỳ 12, không phải kỳ 01
        guard.releaseMonthlyUse(5L, PlanFeature.AI_ADVICE_PER_MONTH, "2026-12");
        verify(usages).release(5L, "AI_ADVICE_PER_MONTH", "2026-12");
    }

    @Test
    void giuLuotTraVeKyDaGiu() {
        when(subs.findByUserId(5L)).thenReturn(Optional.empty());
        when(usages.tryConsume(eq(5L), any(), any(), anyInt())).thenReturn(true);
        assertThat(guard.reserveMonthlyUse(5L, PlanFeature.AI_ADVICE_PER_MONTH)).isEqualTo(PlanGuard.currentPeriod());
    }

    @Test
    void pricesApplyMultiMonthDiscount() {
        assertThat(PlanCatalog.priceFor(Role.CANDIDATE, PlanTier.PRO, 1)).isEqualTo(49_000);
        assertThat(PlanCatalog.priceFor(Role.CANDIDATE, PlanTier.PRO, 3)).isEqualTo(132_000);  // 147.300 → -10%
        assertThat(PlanCatalog.priceFor(Role.EMPLOYER, PlanTier.PREMIUM, 12)).isEqualTo(14_304_000);
        assertThatThrownBy(() -> PlanCatalog.priceFor(Role.CANDIDATE, PlanTier.PRO, 2))
                .isInstanceOf(IllegalArgumentException.class);
    }

}
