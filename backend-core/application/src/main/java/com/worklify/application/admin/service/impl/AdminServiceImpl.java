package com.worklify.application.admin.service.impl;

import com.worklify.application.admin.dto.AdminJobResponse;
import com.worklify.application.common.util.ContentVersion;
import com.worklify.application.common.exception.ResourceNotFoundException;
import com.worklify.application.employer.dto.CompanyProfileResponse;
import com.worklify.application.referencedata.ReferenceValueType;
import com.worklify.domain.auth.model.Role;
import com.worklify.domain.auth.model.User;
import com.worklify.domain.candidate.model.CandidateSkill;
import com.worklify.domain.candidate.repository.CandidateProfileRepository;
import com.worklify.domain.candidate.repository.CandidateSkillRepository;
import com.worklify.domain.candidate.repository.LanguageRepository;
import com.worklify.domain.common.DomainPage;
import com.worklify.domain.employer.repository.CompanyLikeRepository;
import com.worklify.domain.employer.repository.CompanyProfileRepository;
import com.worklify.domain.admin.repository.SystemLogRepository;
import com.worklify.application.admin.dto.DashboardStatsResponse;
import com.worklify.application.admin.dto.SystemLogResponse;
import com.worklify.application.admin.service.AdminService;
import com.worklify.application.auth.dto.UserResponse;
import com.worklify.application.common.dto.PageResponse;
import com.worklify.application.referencedata.dto.SuggestionResponse;
import com.worklify.domain.admin.model.SystemLog;
import com.worklify.domain.application.model.ApplicationStatus;
import com.worklify.domain.application.repository.ApplicationRepository;
import com.worklify.domain.auth.repository.UserRepository;
import com.worklify.domain.common.DomainPageable;
import com.worklify.domain.employer.model.CompanyProfile;
import com.worklify.domain.employer.model.VerificationStatus;
import com.worklify.domain.job.model.JobPosting;
import com.worklify.domain.job.model.JobStatus;
import com.worklify.domain.job.repository.JobPostingRepository;
import com.worklify.domain.referencedata.model.ReferenceValue;
import com.worklify.domain.referencedata.model.ReferenceValueSuggestion;
import com.worklify.domain.referencedata.model.SuggestionStatus;
import com.worklify.domain.referencedata.repository.ReferenceValueRepository;
import com.worklify.domain.referencedata.repository.ReferenceValueSuggestionRepository;
import com.worklify.application.admin.dto.ReferenceValueAdminResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class AdminServiceImpl implements AdminService {

    private final UserRepository userRepository;
    private final JobPostingRepository jobPostingRepository;
    private final ApplicationRepository applicationRepository;
    private final CompanyProfileRepository companyProfileRepository;
    private final CompanyLikeRepository companyLikeRepository;
    private final SystemLogRepository systemLogRepository;
    private final CandidateSkillRepository candidateSkillRepository;
    private final LanguageRepository languageRepository;
    private final ReferenceValueRepository referenceValueRepository;
    private final ReferenceValueSuggestionRepository referenceValueSuggestionRepository;
    private final CandidateProfileRepository candidateProfileRepository;
    private final com.worklify.application.common.mail.NotificationMailer notificationMailer;
    private final com.worklify.application.notification.service.NotificationService notificationService;
    private final com.worklify.domain.subscription.repository.SubscriptionRepository subscriptionRepository;
    private final com.worklify.application.jobalert.service.JobAlertService jobAlertService;

    @Value("${worklify.frontend.base-url:http://localhost:5173}")
    private String frontendBaseUrl = "http://localhost:5173";

    @Override
    @Transactional(readOnly = true)
    public DashboardStatsResponse getDashboardStats() {
        java.time.LocalDateTime nowTime = java.time.LocalDateTime.now();
        java.util.Map<JobStatus, Long> jobsByStatus = new java.util.EnumMap<>(JobStatus.class);
        for (JobStatus status : JobStatus.values()) {
            jobsByStatus.put(status, jobPostingRepository.countByStatus(status));
        }
        // Tin ACTIVE đã quá hạn tách thành nhóm "EXPIRED": không còn nhận hồ sơ nên không tính là đang mở
        long expired = jobPostingRepository.countActiveExpired(nowTime);
        java.util.Map<String, Long> distribution = new java.util.LinkedHashMap<>();
        for (JobStatus status : JobStatus.values()) {
            long count = jobsByStatus.get(status);
            if (status == JobStatus.ACTIVE) {
                distribution.put(status.name(), Math.max(0, count - expired));
                distribution.put("EXPIRED", expired);
            } else {
                distribution.put(status.name(), count);
            }
        }
        List<DashboardStatsResponse.ChartData> jobDist = distribution.entrySet().stream()
                .map(e -> DashboardStatsResponse.ChartData.builder().name(e.getKey()).value(e.getValue()).build())
                .toList();

        // Hoạt động 7 ngày gần nhất: lấy thời điểm đăng tin / nộp đơn từ đầu ngày thứ 7 về trước, rồi gom theo ngày
        java.time.LocalDate today = java.time.LocalDate.now();
        java.time.LocalDate firstDay = today.minusDays(6);
        java.time.LocalDateTime since = firstDay.atStartOfDay();
        java.util.Map<java.time.LocalDate, Long> jobsPerDay = countPerDay(jobPostingRepository.findCreatedAtSince(since));
        java.util.Map<java.time.LocalDate, Long> appsPerDay = countPerDay(applicationRepository.findAppliedAtSince(since));
        List<DashboardStatsResponse.DailyActivity> activity = firstDay.datesUntil(today.plusDays(1))
                .map(d -> DashboardStatsResponse.DailyActivity.builder()
                        .date(d)
                        .jobs(jobsPerDay.getOrDefault(d, 0L))
                        .applications(appsPerDay.getOrDefault(d, 0L))
                        .build())
                .toList();

        return DashboardStatsResponse.builder()
                .totalUsers(userRepository.count())
                .totalCandidates(userRepository.countByRole(Role.CANDIDATE))
                .totalCompanies(companyProfileRepository.countAll())
                .pendingCompanies(companyProfileRepository.countByVerificationStatus(VerificationStatus.PENDING))
                // Cùng con số "việc làm đang mở" ở trang chủ / trang tìm việc
                .activeJobs(jobPostingRepository.countPublicOpen(nowTime))
                .pendingJobs(jobsByStatus.get(JobStatus.PENDING))
                .totalApplications(applicationRepository.countAll())
                .successfulApplications(applicationRepository.countByStatus(ApplicationStatus.ACCEPTED))
                .newJobsLast7Days(activity.stream().mapToLong(DashboardStatsResponse.DailyActivity::getJobs).sum())
                .newApplicationsLast7Days(activity.stream().mapToLong(DashboardStatsResponse.DailyActivity::getApplications).sum())
                .activity(activity)
                .jobDistribution(jobDist)
                .build();
    }

    private static java.util.Map<java.time.LocalDate, Long> countPerDay(List<java.time.LocalDateTime> times) {
        return times.stream()
                .filter(java.util.Objects::nonNull)
                .collect(Collectors.groupingBy(java.time.LocalDateTime::toLocalDate, Collectors.counting()));
    }

    @Override
    public void moderateJob(Long adminId, Long jobId, boolean approve, String reason, String contentVersion) {
        jobPostingRepository.findCompanyIdById(jobId).ifPresent(companyProfileRepository::lockById);
        jobPostingRepository.lockById(jobId);
        JobPosting job = jobPostingRepository.findById(jobId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tin tuyển dụng"));
        requireSameContent(contentVersion, versionOf(job), "tin");

        if (approve) {
            // Tin của công ty bị từ chối sẽ không hiện công khai, duyệt cũng vô nghĩa: phải duyệt lại công ty trước
            companyProfileRepository.findById(job.getCompanyId())
                    .filter(c -> c.getVerificationStatus() == VerificationStatus.REJECTED)
                    .ifPresent(c -> {
                        throw new IllegalStateException(
                                "Hồ sơ doanh nghiệp của tin này đang bị từ chối, hãy duyệt lại doanh nghiệp trước khi duyệt tin.");
                    });
            job.publish();
        } else {
            job.reject(reason);
        }
        jobPostingRepository.save(job);
        if (approve) {
            jobAlertService.jobOpened(jobId);
        }

        systemLogRepository.save(SystemLog.record(
                adminId,
                approve ? "APPROVE_JOB" : "REJECT_JOB",
                "Job ID: " + jobId + (approve ? "" : ". Lý do: " + job.getRejectionReason())
        ));

        companyProfileRepository.findById(job.getCompanyId()).ifPresent(company -> notifyOwner(
                company.getUserId(),
                approve ? "Tin tuyển dụng đã được duyệt: " + job.getTitle()
                        : "Tin tuyển dụng bị từ chối: " + job.getTitle(),
                approve
                        ? "Tin \"" + job.getTitle() + "\" đã được duyệt và đang hiển thị với ứng viên."
                        : "Tin \"" + job.getTitle() + "\" chưa được duyệt.\n\nLý do: " + job.getRejectionReason()
                                + "\n\nBạn có thể sửa tin rồi gửi lại, tin sẽ được duyệt lại.",
                "/employer/jobs"));
    }

    /** Nội dung đã khác bản admin đang xem (NTD vừa sửa) thì không cho duyệt/từ chối. */
    private static void requireSameContent(String seen, String current, String what) {
        if (seen != null && !seen.isBlank() && !seen.equals(current)) {
            throw new IllegalStateException("Nhà tuyển dụng vừa sửa " + what
                    + " này. Vui lòng xem lại nội dung mới rồi duyệt.");
        }
    }

    private static String versionOf(JobPosting job) {
        return ContentVersion.of(job.getTitle(), job.getDescription(), job.getRequirements(), job.getSalaryRange(),
                job.getSalaryMin(), job.getSalaryMax(), job.getLocation(), job.getWorkType(), job.getIndustry(),
                job.getExpiresAt());
    }

    private static String versionOf(CompanyProfile company) {
        return ContentVersion.of(company.getCompanyName(), company.getWebsite(), company.getDescription(),
                company.getLogoUrl(), company.getIndustry(), company.getCompanySize(), company.getFoundedYear(),
                company.getAddress());
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<AdminJobResponse> getJobsByStatus(JobStatus status, DomainPageable pageable) {
        JobStatus effective = status != null ? status : JobStatus.PENDING;
        com.worklify.domain.common.DomainPage<JobPosting> page = jobPostingRepository.findByStatus(effective, pageable);
        java.util.Map<Long, CompanyProfile> companies = companyProfileRepository.findAllByIds(
                page.getContent().stream().map(JobPosting::getCompanyId).collect(Collectors.toSet()));
        return toPageResponse(page, job -> {
                    CompanyProfile company = companies.get(job.getCompanyId());

                    return AdminJobResponse.builder()
                            .id(job.getId())
                            .companyId(job.getCompanyId())
                            .rejectionReason(job.getRejectionReason())
                            .title(job.getTitle())
                            .companyName(company == null ? "Doanh nghiệp không xác định" : company.getCompanyName())
                            .logoUrl(company == null ? null : company.getLogoUrl())
                            .salaryRange(job.getSalaryRange())
                            .location(job.getLocation())
                            .workType(job.getWorkType())
                            .description(job.getDescription())
                            .requirements(job.getRequirements())
                            .status(job.getStatus().name())
                            .createdAt(job.getCreatedAt())
                            .expiresAt(job.getExpiresAt())
                            .contentVersion(versionOf(job))
                            .build();
                });
    }

    /** Đổi trang của domain sang PageResponse, ánh xạ từng phần tử. */
    private static <T, R> PageResponse<R> toPageResponse(com.worklify.domain.common.DomainPage<T> page,
                                                        java.util.function.Function<T, R> mapper) {
        return PageResponse.<R>builder()
                .content(page.getContent().stream().map(mapper).collect(Collectors.toList()))
                .totalElements(page.getTotalElements())
                .totalPages(page.getTotalPages())
                .pageNumber(page.getPageNumber())
                .pageSize(page.getPageSize())
                .build();
    }

    // ==========================================
    // Flow duyệt suggestion tổng quát — thay createSkillMasterData/deleteSkillMasterData
    // ==========================================

    @Override
    @Transactional(readOnly = true)
    public PageResponse<SuggestionResponse> getSuggestions(SuggestionStatus status, DomainPageable pageable) {
        SuggestionStatus effectiveStatus = status != null ? status : SuggestionStatus.PENDING;
        java.util.Map<Long, String[]> requesters = new java.util.HashMap<>();
        return toPageResponse(referenceValueSuggestionRepository.findByStatus(effectiveStatus, pageable), s -> {
            SuggestionResponse response = mapToSuggestionResponse(s);
            String[] who = requesters.computeIfAbsent(s.getRequestedByUserId(), this::describeUser);
            response.setRequesterEmail(who[0]);
            response.setRequesterName(who[1]);
            return response;
        });
    }

    /** [email, tên hiển thị] của người dùng, dùng để admin biết ai gửi đề xuất. */
    private String[] describeUser(Long userId) {
        if (userId == null) return new String[]{null, null};
        String email = userRepository.findById(userId)
                .map(u -> u.getEmail() != null ? u.getEmail().value() : null)
                .orElse(null);
        String name = candidateProfileRepository.findByUserId(userId)
                .map(c -> c.getFullName())
                .orElse(null);
        return new String[]{email, name};
    }

    @Override
    public SuggestionResponse approveSuggestion(Long adminId, Long suggestionId) {
        ReferenceValueSuggestion suggestion = referenceValueSuggestionRepository.findById(suggestionId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đề xuất."));

        switch (suggestion.getRequestType()) {
            // Kỹ năng ứng viên đã tự thêm: giá trị đã có trong danh mục (có thể admin đã đổi tên), duyệt = giữ lại
            case CREATE -> { if (!suggestion.alreadyInCatalog()) applyCreate(suggestion); }
            case EDIT -> applyEdit(suggestion);
            case DELETE -> applyDelete(suggestion);
        }

        // approve() chỉ chuyển trạng thái (xem ghi chú trong ReferenceValueSuggestion.java);
        // hệ quả lên ReferenceValue đã được áp dụng ở các hàm applyXxx phía trên.
        suggestion.approve(adminId);
        ReferenceValueSuggestion saved = referenceValueSuggestionRepository.save(suggestion);

        systemLogRepository.save(SystemLog.record(
                adminId, "APPROVE_SUGGESTION_" + suggestion.getRequestType(),
                "Suggestion ID: " + suggestionId + " (" + suggestion.getType() + ": " + suggestion.getName() + ")"
        ));

        return mapToSuggestionResponse(saved);
    }

    private void applyCreate(ReferenceValueSuggestion suggestion) {
        Optional<ReferenceValue> existing = referenceValueRepository
                .findByTypeAndNameIgnoreCase(suggestion.getType(), suggestion.getName());
        if (existing.isEmpty()) {
            referenceValueRepository.save(ReferenceValue.create(suggestion.getType(), suggestion.getName()));
        }
    }

    private void applyEdit(ReferenceValueSuggestion suggestion) {
        ReferenceValue target = referenceValueRepository.findById(suggestion.getTargetReferenceValueId())
                .orElseThrow(() -> new ResourceNotFoundException("Giá trị cần sửa không còn tồn tại."));
        referenceValueRepository.save(
                ReferenceValue.restore(target.getId(), target.getType(), suggestion.getName())
        );
    }

    private void applyDelete(ReferenceValueSuggestion suggestion) {
        ReferenceValue target = referenceValueRepository.findById(suggestion.getTargetReferenceValueId())
                .orElseThrow(() -> new ResourceNotFoundException("Giá trị cần xóa không còn tồn tại."));
        if (usageCount(target) > 0) {
            throw new IllegalStateException(
                    "'" + target.getName() + "' đang được ứng viên khác sử dụng, không thể xóa. " +
                            "Hãy từ chối đề xuất này và yêu cầu candidate chọn giá trị khác."
            );
        }
        referenceValueRepository.deleteById(target.getId());
    }

    /** Số hồ sơ ứng viên đang dùng giá trị này (kỹ năng hoặc ngoại ngữ). */
    private long usageCount(ReferenceValue value) {
        return switch (value.getType()) {
            case ReferenceValueType.SKILL -> candidateSkillRepository.countBySkillId(value.getId());
            case ReferenceValueType.LANGUAGE -> languageRepository.countByLanguageId(value.getId());
            default -> 0L;
        };
    }

    // ==========================================
    // QUẢN LÝ DANH MỤC (Kỹ năng, Ngôn ngữ) — admin sửa trực tiếp, không qua đề xuất
    // ==========================================

    private static String requireSupportedType(String type) {
        String normalized = type == null ? "" : type.trim().toUpperCase();
        if (!ReferenceValueType.SKILL.equals(normalized) && !ReferenceValueType.LANGUAGE.equals(normalized)) {
            throw new IllegalArgumentException("Loại danh mục không hợp lệ (chỉ SKILL hoặc LANGUAGE).");
        }
        return normalized;
    }

    private ReferenceValueAdminResponse toAdminResponse(ReferenceValue value) {
        return toAdminResponse(value, usageCount(value));
    }

    private static ReferenceValueAdminResponse toAdminResponse(ReferenceValue value, long usageCount) {
        return ReferenceValueAdminResponse.builder()
                .id(value.getId())
                .type(value.getType())
                .name(value.getName())
                .usageCount(usageCount)
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public List<ReferenceValueAdminResponse> getReferenceValues(String type, String keyword) {
        String normalized = requireSupportedType(type);
        // Đếm cả danh mục trong một truy vấn thay vì một truy vấn mỗi giá trị
        java.util.Map<Long, Long> usage = ReferenceValueType.SKILL.equals(normalized)
                ? candidateSkillRepository.countAllBySkill() : languageRepository.countAllByLanguage();
        return referenceValueRepository.searchByTypeAndKeyword(normalized, keyword == null ? "" : keyword.trim()).stream()
                .sorted(java.util.Comparator.comparing(ReferenceValue::getName, String.CASE_INSENSITIVE_ORDER))
                .map(value -> toAdminResponse(value, usage.getOrDefault(value.getId(), 0L)))
                .toList();
    }

    @Override
    public ReferenceValueAdminResponse createReferenceValue(Long adminId, String type, String name) {
        String normalized = requireSupportedType(type);
        String trimmed = name == null ? "" : name.trim();
        if (referenceValueRepository.findByTypeAndNameIgnoreCase(normalized, trimmed).isPresent()) {
            throw new IllegalStateException("'" + trimmed + "' đã có trong danh mục.");
        }
        ReferenceValue saved = referenceValueRepository.save(ReferenceValue.create(normalized, trimmed));
        systemLogRepository.save(SystemLog.record(adminId, "CREATE_REFERENCE_VALUE",
                normalized + ": " + saved.getName()));
        return toAdminResponse(saved);
    }

    @Override
    public ReferenceValueAdminResponse renameReferenceValue(Long adminId, Long id, String name) {
        ReferenceValue target = referenceValueRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy giá trị danh mục."));
        String trimmed = name == null ? "" : name.trim();
        if (trimmed.isEmpty()) {
            throw new IllegalArgumentException("Tên danh mục không được để trống");
        }
        referenceValueRepository.findByTypeAndNameIgnoreCase(target.getType(), trimmed)
                .filter(other -> !other.getId().equals(id))
                .ifPresent(other -> {
                    throw new IllegalStateException("'" + trimmed + "' đã có trong danh mục.");
                });
        ReferenceValue saved = referenceValueRepository.save(ReferenceValue.restore(id, target.getType(), trimmed));
        systemLogRepository.save(SystemLog.record(adminId, "RENAME_REFERENCE_VALUE",
                target.getType() + ": " + target.getName() + " → " + trimmed));
        return toAdminResponse(saved);
    }

    @Override
    public void deleteReferenceValue(Long adminId, Long id) {
        ReferenceValue target = referenceValueRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy giá trị danh mục."));
        long used = usageCount(target);
        if (used > 0) {
            throw new IllegalStateException("'" + target.getName() + "' đang được " + used
                    + " hồ sơ ứng viên sử dụng, không thể xóa. Bạn có thể đổi tên thay vì xóa.");
        }
        referenceValueRepository.deleteById(id);
        systemLogRepository.save(SystemLog.record(adminId, "DELETE_REFERENCE_VALUE",
                target.getType() + ": " + target.getName()));
    }

    @Override
    public SuggestionResponse rejectSuggestion(Long adminId, Long suggestionId, String reviewNote, Long replaceWithId) {
        ReferenceValueSuggestion suggestion = referenceValueSuggestionRepository.findById(suggestionId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đề xuất."));

        suggestion.reject(adminId, reviewNote);
        String outcome = suggestion.alreadyInCatalog()
                ? retractAddedValue(suggestion.getTargetReferenceValueId(), replaceWithId)
                : "";
        ReferenceValueSuggestion saved = referenceValueSuggestionRepository.save(suggestion);

        systemLogRepository.save(SystemLog.record(
                adminId, "REJECT_SUGGESTION",
                "Suggestion ID: " + suggestionId + ". Lý do: " + reviewNote + outcome
        ));

        return mapToSuggestionResponse(saved);
    }

    /**
     * Hậu kiểm: gỡ một kỹ năng ứng viên đã tự thêm. Hồ sơ đang dùng được chuyển sang kỹ năng
     * replaceWithId (giữ trình độ/vị trí; hồ sơ đã có sẵn kỹ năng đó thì chỉ bỏ dòng cũ),
     * hoặc bị gỡ kỹ năng nếu không chọn kỹ năng thay thế. Sau đó xoá giá trị khỏi danh mục.
     */
    private String retractAddedValue(Long valueId, Long replaceWithId) {
        Optional<ReferenceValue> found = referenceValueRepository.findById(valueId);
        if (found.isEmpty()) return " (giá trị đã bị xoá trước đó)";
        ReferenceValue value = found.get();
        if (!ReferenceValueType.SKILL.equals(value.getType())) {
            throw new IllegalStateException("Chỉ kỹ năng mới có thể gộp/gỡ khi từ chối.");
        }

        ReferenceValue replacement = null;
        if (replaceWithId != null) {
            replacement = referenceValueRepository.findById(replaceWithId)
                    .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy kỹ năng thay thế."));
            if (replacement.getId().equals(value.getId()) || !value.getType().equals(replacement.getType())) {
                throw new IllegalArgumentException("Kỹ năng thay thế phải là một kỹ năng khác trong danh mục.");
            }
        }

        List<CandidateSkill> users = candidateSkillRepository.findBySkillId(value.getId());
        for (CandidateSkill cs : users) {
            candidateSkillRepository.deleteByCandidateIdAndSkillId(cs.getCandidateId(), value.getId());
            if (replacement != null
                    && candidateSkillRepository.findByCandidateIdAndSkillId(cs.getCandidateId(), replacement.getId()).isEmpty()) {
                candidateSkillRepository.save(CandidateSkill.builder()
                        .candidateId(cs.getCandidateId())
                        .skillId(replacement.getId())
                        .level(cs.getLevel())
                        .note(cs.getNote())
                        .yearsOfEx(cs.getYearsOfEx())
                        .displayOrder(cs.getDisplayOrder())
                        .build());
            }
        }
        referenceValueRepository.deleteById(value.getId());

        return replacement != null
                ? ". Gộp '" + value.getName() + "' vào '" + replacement.getName() + "' (" + users.size() + " hồ sơ)"
                : ". Gỡ '" + value.getName() + "' khỏi " + users.size() + " hồ sơ";
    }

    private SuggestionResponse mapToSuggestionResponse(ReferenceValueSuggestion s) {
        return SuggestionResponse.builder()
                .id(s.getId())
                .type(s.getType())
                .name(s.getName())
                .requestedByUserId(s.getRequestedByUserId())
                .requestType(s.getRequestType())
                .targetReferenceValueId(s.getTargetReferenceValueId())
                .status(s.getStatus())
                .reviewedByAdminId(s.getReviewedByAdminId())
                .reviewNote(s.getReviewNote())
                .createdAt(s.getCreatedAt())
                .reviewedAt(s.getReviewedAt())
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<SystemLogResponse> getSystemLogs(DomainPageable pageable) {
        DomainPage<SystemLog> page = systemLogRepository.findAll(pageable);
        return PageResponse.<SystemLogResponse>builder()
                .content(page.getContent().stream()
                        .map(log -> SystemLogResponse.builder()
                                .id(log.getId())
                                .userId(log.getUserId())
                                .action(log.getAction())
                                .details(log.getDetails())
                                .createdAt(log.getCreatedAt())
                                .build())
                        .collect(Collectors.toList()))
                .totalElements(page.getTotalElements())
                .totalPages(page.getTotalPages())
                .pageNumber(page.getPageNumber())
                .pageSize(page.getPageSize())
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<UserResponse> getAllUsers(String keyword, com.worklify.domain.auth.model.Role role, DomainPageable pageable) {
        DomainPage<User> page = userRepository.search(keyword, role, pageable);
        LocalDateTime now = LocalDateTime.now();
        java.util.Map<Long, com.worklify.domain.subscription.model.Subscription> subs = subscriptionRepository
                .findByUserIds(page.getContent().stream().map(User::getId).toList()).stream()
                .collect(Collectors.toMap(com.worklify.domain.subscription.model.Subscription::getUserId, s -> s));

        // Tên hiển thị lấy theo lô (2 truy vấn cho cả trang) thay vì 1 truy vấn mỗi người
        List<Long> ids = page.getContent().stream().map(User::getId).toList();
        java.util.Map<Long, String> candidateNames = candidateProfileRepository.findFullNamesByUserIds(ids);
        java.util.Map<Long, String> companyNames = companyProfileRepository.findCompanyNamesByUserIds(ids);

        List<UserResponse> content = page.getContent().stream().map(user -> {
            String emailStr = user.getEmail() != null ? user.getEmail().value() : "Chưa cập nhật";

            String name = null;
            if (user.getRole() == com.worklify.domain.auth.model.Role.CANDIDATE) name = candidateNames.get(user.getId());
            else if (user.getRole() == com.worklify.domain.auth.model.Role.EMPLOYER) name = companyNames.get(user.getId());
            String fullName = name != null && !name.isBlank() ? name : "Chưa cập nhật tên";

            return UserResponse.builder()
                    .id(user.getId())
                    .email(emailStr)
                    .fullName(fullName)
                    .phone(user.getPhone() != null ? user.getPhone().value() : null)
                    .role(user.getRole())
                    .status(user.getStatus())
                    .planTier(planTierOf(user, subs.get(user.getId()), now))
                    .planExpiresAt(planExpiryOf(user, subs.get(user.getId()), now))
                    .build();
        }).collect(Collectors.toList());

        return PageResponse.<UserResponse>builder()
                .content(content)
                .totalElements(page.getTotalElements())
                .totalPages(page.getTotalPages())
                .pageNumber(page.getPageNumber())
                .pageSize(page.getPageSize())
                .build();
    }

    @Override
    public void banUser(Long adminId, Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Người dùng không tồn tại."));
        if (user.getRole() == Role.ADMIN) {
            throw new IllegalArgumentException("Không thể khóa tài khoản quản trị viên.");
        }
        user.ban();
        userRepository.save(user);
        systemLogRepository.save(SystemLog.record(adminId, "BAN_USER", "User ID: " + userId));
    }

    @Override
    public void unbanUser(Long adminId, Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Người dùng không tồn tại."));
        user.unban();
        userRepository.save(user);
        systemLogRepository.save(SystemLog.record(adminId, "UNBAN_USER", "User ID: " + userId));
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<CompanyProfileResponse> getCompaniesByStatus(VerificationStatus status, DomainPageable pageable) {
        VerificationStatus effective = status != null ? status : VerificationStatus.PENDING;
        var page = companyProfileRepository.findByVerificationStatus(effective, pageable);
        // Đếm theo lô cho cả trang (trước đây 2 truy vấn cho mỗi công ty)
        List<Long> ids = page.getContent().stream().map(CompanyProfile::getId).toList();
        java.util.Map<Long, Integer> likes = companyLikeRepository.countLikesByCompanies(ids);
        java.util.Map<Long, Long> openJobs = jobPostingRepository.countOpenJobsByCompanies(ids, java.time.LocalDateTime.now());
        return toPageResponse(page,
                profile -> CompanyProfileResponse.builder()
                        .id(profile.getId())
                        .userId(profile.getUserId())
                        .companyName(profile.getCompanyName())
                        .website(profile.getWebsite())
                        .description(profile.getDescription())
                        .logoUrl(profile.getLogoUrl())
                        .verificationStatus(profile.getVerificationStatus())
                        .rejectionReason(profile.getRejectionReason())
                        .industry(profile.getIndustry())
                        .companySize(profile.getCompanySize())
                        .foundedYear(profile.getFoundedYear())
                        .address(profile.getAddress())
                        .likeCount(likes.getOrDefault(profile.getId(), 0))
                        .isLiked(false)
                        .activeJobsCount(openJobs.getOrDefault(profile.getId(), 0L).intValue())
                        .contentVersion(versionOf(profile))
                        .build());
    }

    @Override
    public void moderateCompany(Long adminId, Long companyId, boolean approve, String reason, String contentVersion) {
        companyProfileRepository.lockById(companyId);
        CompanyProfile company = companyProfileRepository.findById(companyId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy doanh nghiệp"));
        requireSameContent(contentVersion, versionOf(company), "hồ sơ doanh nghiệp");

        if (approve) {
            company.approve();
        } else {
            company.reject(reason);
        }
        companyProfileRepository.save(company);

        systemLogRepository.save(SystemLog.record(
                adminId,
                approve ? "APPROVE_COMPANY" : "REJECT_COMPANY",
                "Company ID: " + companyId + (approve ? "" : ". Lý do: " + company.getRejectionReason())
        ));

        notifyOwner(
                company.getUserId(),
                approve ? "Hồ sơ doanh nghiệp đã được duyệt" : "Hồ sơ doanh nghiệp chưa được duyệt",
                approve
                        ? "Hồ sơ \"" + company.getCompanyName() + "\" đã được duyệt. Bạn có thể đăng tin tuyển dụng ngay."
                        : "Hồ sơ \"" + company.getCompanyName() + "\" chưa được duyệt.\n\nLý do: "
                                + company.getRejectionReason()
                                + "\n\nVui lòng cập nhật hồ sơ, hệ thống sẽ gửi lại cho admin duyệt.",
                "/employer/profile");
    }

    private static String planTierOf(User user, com.worklify.domain.subscription.model.Subscription sub, LocalDateTime now) {
        if (user.getRole() == com.worklify.domain.auth.model.Role.ADMIN) return null;
        return sub == null ? "FREE" : sub.effectiveTier(now).name();
    }

    private static LocalDateTime planExpiryOf(User user, com.worklify.domain.subscription.model.Subscription sub, LocalDateTime now) {
        if (sub == null || user.getRole() == com.worklify.domain.auth.model.Role.ADMIN) return null;
        return sub.effectiveTier(now) == com.worklify.domain.subscription.model.PlanTier.FREE ? null : sub.getExpiresAt();
    }

    /**
     * Báo kết quả kiểm duyệt cho chủ tài khoản: chuông trong ứng dụng và email, email gửi sau khi commit và trên luồng riêng
     * (trước đây gửi ngay trong transaction: lưu lỗi bị rollback thì NTD vẫn nhận email "đã duyệt",
     * và SMTP chậm thì giữ transaction DB). Lỗi gửi mail chỉ ghi log.
     */
    private void notifyOwner(Long userId, String subject, String message, String path) {
        notificationService.notifyUser(userId, subject, message.replaceAll("\\s*\\n+\\s*", " "), path);
        String email = userRepository.findById(userId)
                .map(u -> u.getEmail() != null ? u.getEmail().value() : null)
                .orElse(null);
        if (email == null) return;
        String link = frontendBaseUrl.replaceAll("/+$", "") + path;
        notificationMailer.sendAfterCommit(email, "Worklify: " + subject,
                "Xin chào,\n\n" + message + "\n\nXem chi tiết: " + link + "\n\nĐội ngũ Worklify",
                "kiểm duyệt userId=" + userId);
    }
}