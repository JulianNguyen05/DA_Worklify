package com.worklify.application.subscription;

import com.worklify.domain.auth.model.Role;
import com.worklify.domain.subscription.model.PlanTier;

import java.util.EnumMap;
import java.util.List;
import java.util.Map;

/**
 * Bảng giá và hạn mức của các gói (đặt trong code cho đồ án; muốn đổi giá/hạn mức thì sửa ở đây).
 * Giá tính theo tháng, VNĐ. Mua nhiều tháng được giảm theo {@link #discountPercent(int)}.
 */
public final class PlanCatalog {

    public static final int UNLIMITED = -1;
    public static final List<Integer> ALLOWED_MONTHS = List.of(1, 3, 12);

    public record PlanDefinition(Role audience, PlanTier tier, String name, long monthlyPrice,
                                 Map<PlanFeature, Integer> limits) {
        public int limit(PlanFeature feature) {
            return limits.getOrDefault(feature, 0);
        }
    }

    private static final Map<Role, Map<PlanTier, PlanDefinition>> PLANS = new EnumMap<>(Role.class);

    static {
        register(Role.CANDIDATE, PlanTier.FREE, "Miễn phí", 0,
                Map.of(PlanFeature.CV_LIMIT, 3, PlanFeature.AI_ADVICE_PER_MONTH, 3, PlanFeature.PREMIUM_TEMPLATES, 0,
                        PlanFeature.CHATBOT_PER_MONTH, 30));
        register(Role.CANDIDATE, PlanTier.PRO, "Pro", 49_000,
                Map.of(PlanFeature.CV_LIMIT, 10, PlanFeature.AI_ADVICE_PER_MONTH, 30, PlanFeature.PREMIUM_TEMPLATES, 1,
                        PlanFeature.CHATBOT_PER_MONTH, 300));
        register(Role.CANDIDATE, PlanTier.PREMIUM, "Premium", 99_000,
                Map.of(PlanFeature.CV_LIMIT, UNLIMITED, PlanFeature.AI_ADVICE_PER_MONTH, UNLIMITED, PlanFeature.PREMIUM_TEMPLATES, 1,
                        PlanFeature.CHATBOT_PER_MONTH, UNLIMITED));

        register(Role.EMPLOYER, PlanTier.FREE, "Miễn phí", 0,
                Map.of(PlanFeature.OPEN_JOB_LIMIT, 2, PlanFeature.AI_RANKING, 0, PlanFeature.CANDIDATE_SEARCH, 0,
                        PlanFeature.EMPLOYER_CHATBOT_PER_MONTH, 30));
        register(Role.EMPLOYER, PlanTier.PRO, "Pro", 499_000,
                Map.of(PlanFeature.OPEN_JOB_LIMIT, 10, PlanFeature.AI_RANKING, 1, PlanFeature.CANDIDATE_SEARCH, 0,
                        PlanFeature.EMPLOYER_CHATBOT_PER_MONTH, 300));
        register(Role.EMPLOYER, PlanTier.PREMIUM, "Premium", 1_490_000,
                Map.of(PlanFeature.OPEN_JOB_LIMIT, UNLIMITED, PlanFeature.AI_RANKING, 1, PlanFeature.CANDIDATE_SEARCH, 1,
                        PlanFeature.EMPLOYER_CHATBOT_PER_MONTH, UNLIMITED));
    }

    private PlanCatalog() {
    }

    private static void register(Role audience, PlanTier tier, String name, long price, Map<PlanFeature, Integer> limits) {
        PLANS.computeIfAbsent(audience, r -> new EnumMap<>(PlanTier.class))
                .put(tier, new PlanDefinition(audience, tier, name, price, new EnumMap<>(limits)));
    }

    /** Các gói của một vai trò (FREE → PREMIUM); ADMIN không có gói. */
    public static List<PlanDefinition> plansFor(Role audience) {
        Map<PlanTier, PlanDefinition> map = PLANS.get(audience);
        return map == null ? List.of() : List.copyOf(map.values());
    }

    public static PlanDefinition get(Role audience, PlanTier tier) {
        Map<PlanTier, PlanDefinition> map = PLANS.get(audience);
        if (map == null || !map.containsKey(tier)) {
            throw new IllegalArgumentException("Vai trò này không có gói " + tier + ".");
        }
        return map.get(tier);
    }

    /**
     * Lên hạng khi gói cũ còn hạn: thời gian còn lại của gói cũ được quy đổi theo giá tháng sang gói mới
     * (ví dụ còn 10 tháng Pro 49.000đ → khoảng 4,9 tháng Premium 99.000đ) để người dùng không mất phần đã trả.
     * Không lên hạng (cùng hạng, xuống hạng, đang Miễn phí) → 0.
     */
    public static java.time.Duration upgradeCredit(Role audience, PlanTier from, PlanTier to, java.time.Duration remaining) {
        if (from == null || from == PlanTier.FREE || to == null || from == to || !to.isAtLeast(from)
                || remaining == null || remaining.isNegative() || remaining.isZero()) {
            return java.time.Duration.ZERO;
        }
        long fromPrice = get(audience, from).monthlyPrice();
        long toPrice = get(audience, to).monthlyPrice();
        if (fromPrice <= 0 || toPrice <= 0) {
            return java.time.Duration.ZERO;
        }
        return java.time.Duration.ofSeconds(Math.multiplyExact(remaining.getSeconds(), fromPrice) / toPrice);
    }

    public static int discountPercent(int months) {
        return switch (months) {
            case 3 -> 10;
            case 12 -> 20;
            default -> 0;
        };
    }

    /** Tổng tiền cho số tháng đã chọn, làm tròn tới 1.000đ. */
    public static long priceFor(Role audience, PlanTier tier, int months) {
        if (!ALLOWED_MONTHS.contains(months)) {
            throw new IllegalArgumentException("Chỉ mua được gói 1, 3 hoặc 12 tháng.");
        }
        long raw = get(audience, tier).monthlyPrice() * months * (100 - discountPercent(months)) / 100;
        return Math.round(raw / 1000.0) * 1000;
    }

    /** Gói rẻ nhất đáp ứng được giá trị cần (dùng để gợi ý nâng cấp). */
    public static PlanTier cheapestTierAllowing(Role audience, PlanFeature feature, long needed) {
        for (PlanDefinition plan : plansFor(audience)) {
            int limit = plan.limit(feature);
            if (limit == UNLIMITED || limit >= needed) {
                return plan.tier();
            }
        }
        return PlanTier.PREMIUM;
    }
}
