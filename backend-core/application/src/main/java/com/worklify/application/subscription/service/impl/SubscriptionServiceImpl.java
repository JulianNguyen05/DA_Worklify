package com.worklify.application.subscription.service.impl;

import com.worklify.application.common.exception.ForbiddenOperationException;
import com.worklify.application.common.exception.ResourceNotFoundException;
import com.worklify.application.subscription.PlanCatalog;
import com.worklify.application.subscription.PlanCatalog.PlanDefinition;
import com.worklify.application.subscription.PlanFeature;
import com.worklify.application.subscription.PlanGuard;
import com.worklify.application.subscription.dto.MySubscriptionResponse;
import com.worklify.application.subscription.dto.PaymentTransactionResponse;
import com.worklify.application.subscription.dto.PlanResponse;
import com.worklify.application.subscription.port.PaymentGatewayPort;
import com.worklify.application.subscription.service.SubscriptionService;
import com.worklify.domain.admin.model.SystemLog;
import com.worklify.domain.admin.repository.SystemLogRepository;
import com.worklify.domain.auth.model.Role;
import com.worklify.domain.auth.model.User;
import com.worklify.domain.auth.repository.UserRepository;
import com.worklify.domain.candidate.repository.CandidateProfileRepository;
import com.worklify.domain.candidate.repository.CvDocumentRepository;
import com.worklify.domain.employer.repository.CompanyProfileRepository;
import com.worklify.domain.job.repository.JobPostingRepository;
import com.worklify.domain.subscription.model.PaymentStatus;
import com.worklify.domain.subscription.model.PaymentTransaction;
import com.worklify.domain.subscription.model.PlanTier;
import com.worklify.domain.subscription.model.Subscription;
import com.worklify.domain.subscription.repository.PaymentTransactionRepository;
import com.worklify.domain.subscription.repository.SubscriptionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class SubscriptionServiceImpl implements SubscriptionService {

    private final UserRepository userRepository;
    private final SubscriptionRepository subscriptionRepository;
    private final PaymentTransactionRepository transactionRepository;
    private final PaymentGatewayPort paymentGateway;
    private final PlanGuard planGuard;
    private final CandidateProfileRepository candidateProfileRepository;
    private final CvDocumentRepository cvDocumentRepository;
    private final CompanyProfileRepository companyProfileRepository;
    private final JobPostingRepository jobPostingRepository;
    private final SystemLogRepository systemLogRepository;

    @Override
    @Transactional(readOnly = true)
    public List<PlanResponse> getPlans(String audience) {
        Role role = parseAudience(audience);
        return PlanCatalog.plansFor(role).stream().map(this::toPlanResponse).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public MySubscriptionResponse getMySubscription(String email) {
        return buildOverview(requireBuyer(email));
    }

    @Override
    public PaymentTransactionResponse checkout(String email, String tier, int months) {
        User user = requireBuyer(email);
        PlanTier planTier = parseTier(tier);
        if (planTier == PlanTier.FREE) {
            throw new IllegalArgumentException("Gói Miễn phí không cần thanh toán.");
        }
        LocalDateTime now = LocalDateTime.now();
        long amount = PlanCatalog.priceFor(user.getRole(), planTier, months);
        subscriptionRepository.findByUserId(user.getId())
                .ifPresent(s -> s.ensureCanBuy(planTier, now));

        PaymentTransaction tx = PaymentTransaction.checkout(user.getId(), planTier, months, amount,
                paymentGateway.providerName(), now);
        return withCarryOverPreview(toTxResponse(transactionRepository.save(tx), user.getRole()), user, tx);
    }

    @Override
    @Transactional(readOnly = true)
    public PaymentTransactionResponse getMyTransaction(String email, Long transactionId) {
        User user = requireBuyer(email);
        PaymentTransaction tx = requireOwnTransaction(user, transactionId);
        return withCarryOverPreview(toTxResponse(tx, user.getRole()), user, tx);
    }

    @Override
    public PaymentTransactionResponse confirmPayment(String email, Long transactionId) {
        // Bấm nhiều lần, trả nhiều đơn hay vừa trả vừa huỷ cùng lúc: xử lý lần lượt, nếu không sẽ thu tiền mà mất tháng đã mua
        userRepository.lockByEmail(email);
        User user = requireBuyer(email);
        PaymentTransaction tx = requireOwnTransaction(user, transactionId);
        if (tx.getStatus() == PaymentStatus.PAID) {
            return toTxResponse(tx, user.getRole()); // bấm lại / tải lại trang: không kích hoạt 2 lần
        }
        LocalDateTime now = LocalDateTime.now();
        // Đơn quá hạn: không thu tiền theo giá đã chốt từ lâu, người dùng tạo đơn mới
        tx.ensurePayable(now);
        Subscription subscription = subscriptionRepository.findByUserId(user.getId())
                .orElseGet(() -> Subscription.free(user.getId()));
        // Kiểm tra trước khi thu tiền (ví dụ đã mua gói cao hơn ở tab khác)
        subscription.ensureCanBuy(tx.getTier(), now);

        java.time.Duration carryOver = carryOver(user.getRole(), subscription, tx.getTier(), now);
        String ref = paymentGateway.charge(tx);
        tx.markPaid(ref, now);
        subscription.activate(tx.getTier(), tx.getMonths(), now, carryOver);
        subscriptionRepository.save(subscription);
        PaymentTransaction saved = transactionRepository.save(tx);
        log.info("Kích hoạt gói {} {} tháng cho userId={} (giao dịch {})", tx.getTier(), tx.getMonths(), user.getId(), tx.getId());
        return toTxResponse(saved, user.getRole());
    }

    @Override
    public PaymentTransactionResponse cancelCheckout(String email, Long transactionId) {
        userRepository.lockByEmail(email);
        User user = requireBuyer(email);
        PaymentTransaction tx = requireOwnTransaction(user, transactionId);
        tx.cancel();
        return toTxResponse(transactionRepository.save(tx), user.getRole());
    }

    @Override
    @Transactional(readOnly = true)
    public List<PaymentTransactionResponse> getMyTransactions(String email) {
        User user = requireBuyer(email);
        return transactionRepository.findByUserId(user.getId(), 50).stream()
                .map(tx -> toTxResponse(tx, user.getRole())).toList();
    }

    @Override
    public MySubscriptionResponse setPlanByAdmin(Long adminId, Long userId, String tier, Integer months) {
        userRepository.lockById(userId);
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng."));
        if (user.getRole() == Role.ADMIN) {
            throw new IllegalArgumentException("Tài khoản admin không dùng gói dịch vụ.");
        }
        PlanTier planTier = parseTier(tier);
        int effectiveMonths = months == null ? 1 : months;
        LocalDateTime now = LocalDateTime.now();
        Subscription subscription = subscriptionRepository.findByUserId(userId)
                .orElseGet(() -> Subscription.free(userId));
        PlanTier before = subscription.effectiveTier(now);
        LocalDateTime beforeExpiry = before == PlanTier.FREE ? null : subscription.getExpiresAt();
        subscription.setByAdmin(planTier, effectiveMonths, now, carryOver(user.getRole(), subscription, planTier, now));
        subscriptionRepository.save(subscription);
        // Ghi nhật ký hệ thống như các thao tác admin khác (cấp / hạ / thu hồi gói người dùng đã trả tiền)
        systemLogRepository.save(SystemLog.record(adminId, "SET_PLAN",
                "User ID: " + userId + ". " + before + (beforeExpiry != null ? " (hết hạn " + beforeExpiry.toLocalDate() + ")" : "")
                        + " → " + planTier + (planTier == PlanTier.FREE ? "" : " " + effectiveMonths + " tháng, hết hạn "
                        + subscription.getExpiresAt().toLocalDate())));
        log.info("Admin {} đặt gói {} ({} tháng) cho userId={}", adminId, planTier, months, userId);
        return buildOverview(user);
    }

    // ---------------------------------------------------------------------

    private MySubscriptionResponse buildOverview(User user) {
        Role role = user.getRole();
        LocalDateTime now = LocalDateTime.now();
        Subscription subscription = subscriptionRepository.findByUserId(user.getId()).orElse(null);
        PlanTier tier = subscription == null ? PlanTier.FREE : subscription.effectiveTier(now);
        PlanDefinition plan = PlanCatalog.get(role, tier);

        Map<String, Long> usage = new LinkedHashMap<>();
        if (role == Role.CANDIDATE) {
            usage.put(PlanFeature.CV_LIMIT.name(), countCvs(user.getId()));
            usage.put(PlanFeature.AI_ADVICE_PER_MONTH.name(),
                    (long) planGuard.usedThisMonth(user.getId(), PlanFeature.AI_ADVICE_PER_MONTH));
        } else {
            usage.put(PlanFeature.OPEN_JOB_LIMIT.name(), countLiveJobs(user.getId(), now));
        }
        PlanFeature chat = PlanFeature.chatbotFor(role);
        usage.put(chat.name(), (long) planGuard.usedThisMonth(user.getId(), chat));

        boolean active = tier != PlanTier.FREE;
        return MySubscriptionResponse.builder()
                .role(role.name())
                .tier(tier.name())
                .planName(plan.name())
                .startedAt(active ? subscription.getStartedAt() : null)
                .expiresAt(active ? subscription.getExpiresAt() : null)
                .limits(limitsOf(plan))
                .usage(usage)
                .build();
    }

    /** Thời gian còn lại của gói cũ quy đổi sang gói mới khi lên hạng (xem PlanCatalog.upgradeCredit). */
    private static java.time.Duration carryOver(Role role, Subscription subscription, PlanTier newTier, LocalDateTime now) {
        return PlanCatalog.upgradeCredit(role, subscription.effectiveTier(now), newTier, subscription.remaining(now));
    }

    private long countCvs(Long userId) {
        return candidateProfileRepository.findByUserId(userId)
                .map(p -> cvDocumentRepository.countByCandidateId(p.getId()))
                .orElse(0L);
    }

    private long countLiveJobs(Long userId, LocalDateTime now) {
        return companyProfileRepository.findByUserId(userId)
                .map(c -> jobPostingRepository.countLiveJobsByCompany(c.getId(), now))
                .orElse(0L);
    }

    private User requireBuyer(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản."));
        if (user.getRole() != Role.CANDIDATE && user.getRole() != Role.EMPLOYER) {
            throw new ForbiddenOperationException("Chỉ ứng viên và nhà tuyển dụng mới dùng gói dịch vụ.");
        }
        return user;
    }

    private PaymentTransaction requireOwnTransaction(User user, Long transactionId) {
        PaymentTransaction tx = transactionRepository.findById(transactionId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy giao dịch."));
        if (!tx.getUserId().equals(user.getId())) {
            // Không tiết lộ giao dịch của người khác có tồn tại hay không
            throw new ResourceNotFoundException("Không tìm thấy giao dịch.");
        }
        return tx;
    }

    private static Role parseAudience(String audience) {
        try {
            Role role = Role.valueOf(audience == null ? "" : audience.trim().toUpperCase(Locale.ROOT));
            if (role == Role.ADMIN) throw new IllegalArgumentException();
            return role;
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Đối tượng bảng giá phải là CANDIDATE (ứng viên) hoặc EMPLOYER (nhà tuyển dụng).");
        }
    }

    private static PlanTier parseTier(String tier) {
        try {
            return PlanTier.valueOf(tier == null ? "" : tier.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Gói không hợp lệ (FREE, PRO hoặc PREMIUM).");
        }
    }

    private static Map<String, Integer> limitsOf(PlanDefinition plan) {
        Map<String, Integer> limits = new LinkedHashMap<>();
        plan.limits().forEach((feature, value) -> limits.put(feature.name(), value));
        return limits;
    }

    private PlanResponse toPlanResponse(PlanDefinition plan) {
        Map<Integer, Long> prices = new LinkedHashMap<>();
        for (int months : PlanCatalog.ALLOWED_MONTHS) {
            prices.put(months, plan.tier() == PlanTier.FREE ? 0L : PlanCatalog.priceFor(plan.audience(), plan.tier(), months));
        }
        return PlanResponse.builder()
                .audience(plan.audience().name())
                .tier(plan.tier().name())
                .name(plan.name())
                .monthlyPrice(plan.monthlyPrice())
                .limits(limitsOf(plan))
                .prices(prices)
                .build();
    }

    /**
     * Giao dịch chờ thanh toán: báo trước gói cũ đang còn hạn sẽ được quy đổi ra bao nhiêu ngày gói mới,
     * để người dùng biết nâng gói không làm mất phần đã trả.
     */
    private PaymentTransactionResponse withCarryOverPreview(PaymentTransactionResponse response, User user, PaymentTransaction tx) {
        if (tx.getStatus() != PaymentStatus.PENDING) {
            return response;
        }
        LocalDateTime now = LocalDateTime.now();
        subscriptionRepository.findByUserId(user.getId()).ifPresent(sub -> {
            java.time.Duration credit = carryOver(user.getRole(), sub, tx.getTier(), now);
            if (!credit.isZero()) {
                response.setCarryOverDays(credit.toDays());
                response.setCarryOverFromPlan(PlanCatalog.get(user.getRole(), sub.effectiveTier(now)).name());
            }
        });
        return response;
    }

    private PaymentTransactionResponse toTxResponse(PaymentTransaction tx, Role role) {
        return PaymentTransactionResponse.builder()
                .id(tx.getId())
                .tier(tx.getTier().name())
                .planName(PlanCatalog.get(role, tx.getTier()).name())
                .months(tx.getMonths())
                .amount(tx.getAmount())
                .status(tx.getStatus().name())
                .provider(tx.getProvider())
                .providerRef(tx.getProviderRef())
                .createdAt(tx.getCreatedAt())
                .paidAt(tx.getPaidAt())
                .build();
    }
}
