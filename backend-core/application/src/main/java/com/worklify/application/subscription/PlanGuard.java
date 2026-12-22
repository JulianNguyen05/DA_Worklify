package com.worklify.application.subscription;

import com.worklify.application.common.exception.PlanUpgradeRequiredException;
import com.worklify.domain.auth.model.Role;
import com.worklify.domain.subscription.model.FeatureUsage;
import com.worklify.domain.subscription.model.PlanTier;
import com.worklify.domain.subscription.repository.FeatureUsageRepository;
import com.worklify.domain.subscription.repository.SubscriptionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.time.YearMonth;

/**
 * Kiểm tra quyền dùng tính năng theo gói. Các service gọi trước khi thực hiện thao tác;
 * vượt hạn mức thì ném {@link PlanUpgradeRequiredException} (HTTP 402).
 * userId ở đây là users.id (không phải id hồ sơ ứng viên/công ty).
 */
@Component
@RequiredArgsConstructor
public class PlanGuard {

    private final SubscriptionRepository subscriptionRepository;
    private final FeatureUsageRepository featureUsageRepository;

    public PlanTier currentTier(Long userId) {
        return subscriptionRepository.findByUserId(userId)
                .map(s -> s.effectiveTier(LocalDateTime.now()))
                .orElse(PlanTier.FREE);
    }

    public int limitOf(Long userId, PlanFeature feature) {
        return PlanCatalog.get(feature.audience(), currentTier(userId)).limit(feature);
    }

    /** Tính năng bật/tắt (giá trị 1 = có). */
    public void requireFeature(Long userId, PlanFeature feature) {
        if (limitOf(userId, feature) == 0) {
            throw upgrade(userId, feature, 1,
                    "Tính năng \"" + feature.label() + "\" không có trong gói hiện tại của bạn.");
        }
    }

    /** Đã có {@code currentCount} mục, chuẩn bị thêm 1 mục nữa. */
    public void requireRoomFor(Long userId, PlanFeature feature, long currentCount) {
        int limit = limitOf(userId, feature);
        if (limit != PlanCatalog.UNLIMITED && currentCount >= limit) {
            throw upgrade(userId, feature, currentCount + 1,
                    "Gói hiện tại cho phép tối đa " + limit + " (" + feature.label().toLowerCase() + ").");
        }
    }

    /** Lượt đã dùng trong tháng này của tính năng có hạn mức theo tháng. */
    public int usedThisMonth(Long userId, PlanFeature feature) {
        return featureUsageRepository.find(userId, feature.name(), currentPeriod())
                .map(FeatureUsage::getUsedCount).orElse(0);
    }

    /**
     * Giữ trước 1 lượt của tính năng có hạn mức theo tháng (nguyên tử ở DB), hết lượt thì 402.
     * Thao tác sau đó thất bại thì gọi {@link #releaseMonthlyUse} để không mất lượt của người dùng.
     * Giữ trước (thay vì kiểm tra rồi mới ghi sau khi xong) để nhiều request gửi cùng lúc không vượt hạn mức.
     * Mỗi câu lệnh ở repository tự commit ngay (transaction riêng), kể cả khi nơi gọi đang trong một transaction dài.
     *
     * @return kỳ (yyyy-MM) đã giữ lượt; truyền lại cho {@link #releaseMonthlyUse} để trả đúng kỳ đó,
     *         kể cả khi thao tác kéo dài qua 0:00 ngày đầu tháng mới
     */
    public String reserveMonthlyUse(Long userId, PlanFeature feature) {
        int limit = limitOf(userId, feature);
        String period = currentPeriod();
        if (!featureUsageRepository.tryConsume(userId, feature.name(), period, limit)) {
            throw upgrade(userId, feature, limit + 1L,
                    "Bạn đã dùng hết " + limit + " lượt " + feature.label().toLowerCase() + " của gói hiện tại.");
        }
        return period;
    }

    /** Trả lại lượt đã giữ ở kỳ {@code period} (giá trị {@link #reserveMonthlyUse} trả về). */
    public void releaseMonthlyUse(Long userId, PlanFeature feature, String period) {
        featureUsageRepository.release(userId, feature.name(), period == null ? currentPeriod() : period);
    }

    static String currentPeriod() {
        return YearMonth.now().toString();
    }

    private PlanUpgradeRequiredException upgrade(Long userId, PlanFeature feature, long needed, String reason) {
        Role audience = feature.audience();
        PlanTier required = PlanCatalog.cheapestTierAllowing(audience, feature, needed);
        PlanTier current = currentTier(userId);
        if (!required.isAtLeast(current) || required == current) {
            required = current == PlanTier.PREMIUM ? PlanTier.PREMIUM : PlanTier.values()[current.ordinal() + 1];
        }
        String name = PlanCatalog.get(audience, required).name();
        return new PlanUpgradeRequiredException(reason + " Nâng cấp lên gói " + name + " để tiếp tục.",
                feature.name(), required.name());
    }

}
