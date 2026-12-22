package com.worklify.application.subscription;

import com.worklify.domain.auth.model.Role;
import com.worklify.domain.subscription.model.PlanTier;
import com.worklify.domain.subscription.model.Subscription;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;

/** Lên hạng khi gói cũ còn hạn không làm mất phần đã trả: thời gian còn lại được quy đổi theo giá tháng. */
class UpgradeCarryOverTest {

    private final LocalDateTime now = LocalDateTime.of(2026, 1, 10, 9, 0);

    @Test
    void quyDoiTheoGiaThang() {
        // Ứng viên: Pro 49.000đ, Premium 99.000đ → 99 ngày Pro ≈ 49 ngày Premium
        Duration credit = PlanCatalog.upgradeCredit(Role.CANDIDATE, PlanTier.PRO, PlanTier.PREMIUM, Duration.ofDays(99));
        assertThat(credit.toDays()).isEqualTo(49);
    }

    @Test
    void khongLenHangThiKhongQuyDoi() {
        assertThat(PlanCatalog.upgradeCredit(Role.CANDIDATE, PlanTier.PRO, PlanTier.PRO, Duration.ofDays(30))).isZero();
        assertThat(PlanCatalog.upgradeCredit(Role.CANDIDATE, PlanTier.PREMIUM, PlanTier.PRO, Duration.ofDays(30))).isZero();
        assertThat(PlanCatalog.upgradeCredit(Role.CANDIDATE, PlanTier.FREE, PlanTier.PRO, Duration.ofDays(30))).isZero();
    }

    @Test
    void nangGoiCongThemPhanConLai() {
        Subscription s = Subscription.free(1L);
        s.activate(PlanTier.PRO, 12, now);
        LocalDateTime oneMonthLater = now.plusMonths(1);
        Duration credit = PlanCatalog.upgradeCredit(Role.EMPLOYER, PlanTier.PRO, PlanTier.PREMIUM, s.remaining(oneMonthLater));

        s.activate(PlanTier.PREMIUM, 1, oneMonthLater, credit);

        // Trước đây hạn mới chỉ là oneMonthLater + 1 tháng: mất 11 tháng Pro đã trả
        assertThat(s.getExpiresAt()).isAfter(oneMonthLater.plusMonths(1).plusDays(100));
        assertThat(s.effectiveTier(oneMonthLater.plusMonths(3))).isEqualTo(PlanTier.PREMIUM);
    }

    @Test
    void adminCapCungGoiThiCongDon() {
        Subscription s = Subscription.free(1L);
        s.activate(PlanTier.PREMIUM, 12, now);
        LocalDateTime paidUntil = s.getExpiresAt();

        s.setByAdmin(PlanTier.PREMIUM, 1, now.plusDays(1));

        // Trước đây bị ghi đè thành now + 1 tháng
        assertThat(s.getExpiresAt()).isEqualTo(paidUntil.plusMonths(1));
    }
}
