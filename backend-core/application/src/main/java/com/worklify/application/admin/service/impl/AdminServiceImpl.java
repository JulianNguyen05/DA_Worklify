package com.worklify.application.admin.service.impl;

import com.worklify.application.admin.dto.AdminJobResponse;
import com.worklify.application.common.exception.ResourceNotFoundException;
import com.worklify.application.employer.dto.CompanyProfileResponse;
import com.worklify.application.referencedata.ReferenceValueType;
import com.worklify.domain.auth.model.Role;
import com.worklify.domain.auth.model.User;
import com.worklify.domain.candidate.model.CandidateProfile;
import com.worklify.domain.candidate.model.CandidateSkill;
import com.worklify.domain.candidate.model.Language;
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
import com.worklify.domain.referencedata.model.SuggestionRequester;
import com.worklify.domain.referencedata.model.SuggestionType;
import com.worklify.domain.referencedata.model.SuggestionStatus;
import com.worklify.domain.referencedata.repository.ReferenceValueRepository;
import com.worklify.domain.referencedata.repository.ReferenceValueSuggestionRepository;
import com.worklify.application.admin.dto.ReferenceValueAdminResponse;
import com.worklify.application.common.port.EmailSenderPort;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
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
    private final EmailSenderPort emailSenderPort;

    // Trình độ mặc định khi tự thêm vào hồ sơ mà người đề xuất chưa chọn (giá trị tiếng Việt như ở frontend)
    private static final String DEFAULT_SKILL_LEVEL = "Trung bình";
    private static final String DEFAULT_LANGUAGE_PROFICIENCY = "Trung cấp";

    @Value("${worklify.frontend.base-url:http://localhost:5173}")
    private String frontendBaseUrl = "http://localhost:5173";

    @Override
    @Transactional(readOnly = true)
    public DashboardStatsResponse getDashboardStats() {
        java.util.Map<JobStatus, Long> jobsByStatus = new java.util.EnumMap<>(JobStatus.class);
        for (JobStatus status : JobStatus.values()) {
            jobsByStatus.put(status, jobPostingRepository.countByStatus(status));
        }
        List<DashboardStatsResponse.ChartData> jobDist = jobsByStatus.entrySet().stream()
                .map(e -> DashboardStatsResponse.ChartData.builder().name(e.getKey().name()).value(e.getValue()).build())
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
                .activeJobs(jobsByStatus.get(JobStatus.ACTIVE))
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
    public void moderateJob(Long adminId, Long jobId, boolean approve, String reason) {
        JobPosting job = jobPostingRepository.findById(jobId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tin tuyển dụng"));

        if (approve) {
            job.publish();
        } else {
            job.reject(reason);
        }
        jobPostingRepository.save(job);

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

    @Override
    @Transactional(readOnly = true)
    public List<AdminJobResponse> getJobsByStatus(JobStatus status) {
        JobStatus effective = status != null ? status : JobStatus.PENDING;
        // Tên công ty: tra một lần cho mỗi công ty thay vì mỗi tin
        java.util.Map<Long, String> companyNames = new java.util.HashMap<>();
        return jobPostingRepository.findByStatus(effective).stream()
                .sorted(java.util.Comparator.comparing(JobPosting::getCreatedAt,
                        java.util.Comparator.nullsLast(java.util.Comparator.reverseOrder())))
                .map(job -> {
                    String companyName = companyNames.computeIfAbsent(job.getCompanyId(), id ->
                            companyProfileRepository.findById(id)
                                    .map(CompanyProfile::getCompanyName)
                                    .orElse("Doanh nghiệp không xác định"));

                    return AdminJobResponse.builder()
                            .id(job.getId())
                            .companyId(job.getCompanyId())
                            .rejectionReason(job.getRejectionReason())
                            .title(job.getTitle())
                            .companyName(companyName)
                            .salaryRange(job.getSalaryRange())
                            .location(job.getLocation())
                            .workType(job.getWorkType())
                            .description(job.getDescription())
                            .requirements(job.getRequirements())
                            .status(job.getStatus().name())
                            .createdAt(job.getCreatedAt())
                            .expiresAt(job.getExpiresAt())
                            .build();
                })
                .collect(Collectors.toList());
    }

    // ==========================================
    // [ĐÃ SỬA] Flow duyệt suggestion tổng quát — thay createSkillMasterData/deleteSkillMasterData
    // ==========================================

    @Override
    @Transactional(readOnly = true)
    public List<SuggestionResponse> getSuggestions(SuggestionStatus status) {
        SuggestionStatus effectiveStatus = status != null ? status : SuggestionStatus.PENDING;
        java.util.Map<Long, String[]> requesters = new java.util.HashMap<>();
        return referenceValueSuggestionRepository.findByStatus(effectiveStatus).stream()
                .map(s -> {
                    SuggestionResponse response = mapToSuggestionResponse(s);
                    String[] who = requesters.computeIfAbsent(s.getRequestedByUserId(), this::describeUser);
                    response.setRequesterEmail(who[0]);
                    response.setRequesterName(who[1]);
                    response.setRequesterCount(requestersOf(s).size());
                    return response;
                })
                .collect(Collectors.toList());
    }

    /**
     * Người đề xuất (userId → trình độ muốn gắn), theo thứ tự gửi. Gồm người gửi đầu tiên
     * (requested_by_user_id, dữ liệu cũ chỉ có cột này) và những người được gộp vào sau.
     */
    private java.util.LinkedHashMap<Long, String> requestersOf(ReferenceValueSuggestion s) {
        java.util.LinkedHashMap<Long, String> result = new java.util.LinkedHashMap<>();
        if (s.getRequestedByUserId() != null) result.put(s.getRequestedByUserId(), null);
        for (SuggestionRequester r : referenceValueSuggestionRepository.findRequesters(s.getId())) {
            result.put(r.getUserId(), r.getLevel());
        }
        return result;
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
        // Kiểm tra trạng thái trước khi đụng tới danh mục/hồ sơ (duyệt lại → 409, không gán thêm lần nữa)
        if (suggestion.getStatus() != SuggestionStatus.PENDING) {
            throw new IllegalStateException("Đề xuất này đã được xử lý.");
        }

        java.util.LinkedHashMap<Long, String> requesters = requestersOf(suggestion);
        switch (suggestion.getRequestType()) {
            case CREATE -> {
                ReferenceValue value = applyCreate(suggestion);
                requesters.forEach((userId, level) -> assignToProfile(userId, value, level));
            }
            case EDIT -> applyEdit(suggestion);
            case DELETE -> applyDelete(suggestion);
        }

        // approve() chỉ chuyển trạng thái (xem ghi chú trong ReferenceValueSuggestion.java);
        // hệ quả lên ReferenceValue đã được áp dụng ở các hàm applyXxx phía trên.
        suggestion.approve(adminId);
        ReferenceValueSuggestion saved = referenceValueSuggestionRepository.save(suggestion);

        systemLogRepository.save(SystemLog.record(
                adminId, "APPROVE_SUGGESTION_" + suggestion.getRequestType(),
                "Suggestion ID: " + suggestionId + " (" + suggestion.getType() + ": " + suggestion.getName()
                        + ", " + requesters.size() + " người đề xuất)"
        ));

        String label = typeLabel(suggestion.getType());
        String message = suggestion.getRequestType() == SuggestionType.CREATE
                ? "Đề xuất " + label + " \"" + suggestion.getName() + "\" của bạn đã được duyệt và đã được thêm vào hồ sơ của bạn."
                : "Đề xuất " + label + " \"" + suggestion.getName() + "\" của bạn đã được duyệt.";
        requesters.keySet().forEach(userId -> notifyOwner(
                userId, "Đề xuất " + label + " đã được duyệt", message, "/candidate/profile"));

        SuggestionResponse response = mapToSuggestionResponse(saved);
        response.setRequesterCount(requesters.size());
        return response;
    }

    private static String typeLabel(String type) {
        return ReferenceValueType.LANGUAGE.equals(type) ? "ngôn ngữ" : "kỹ năng";
    }

    private ReferenceValue applyCreate(ReferenceValueSuggestion suggestion) {
        return referenceValueRepository
                .findByTypeAndNameIgnoreCase(suggestion.getType(), suggestion.getName())
                .orElseGet(() -> referenceValueRepository.save(
                        ReferenceValue.create(suggestion.getType(), suggestion.getName())));
    }

    /**
     * Thêm giá trị vừa duyệt vào hồ sơ người đề xuất (bỏ qua nếu chưa có hồ sơ hoặc đã có sẵn),
     * với trình độ họ chọn lúc đề xuất (mặc định "Trung bình" / "Trung cấp").
     */
    private void assignToProfile(Long userId, ReferenceValue value, String level) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId).orElse(null);
        if (profile == null) return;
        Long candidateId = profile.getId();
        if (ReferenceValueType.SKILL.equals(value.getType())) {
            List<CandidateSkill> current = candidateSkillRepository.findByCandidateId(candidateId);
            if (current.stream().anyMatch(cs -> value.getId().equals(cs.getSkillId()))) return;
            int nextOrder = current.stream().mapToInt(CandidateSkill::getDisplayOrder).max().orElse(-1) + 1;
            candidateSkillRepository.save(CandidateSkill.builder()
                    .candidateId(candidateId)
                    .skillId(value.getId())
                    .level(level != null ? level : DEFAULT_SKILL_LEVEL)
                    .note("")
                    .yearsOfEx(0)
                    .displayOrder(nextOrder)
                    .build());
        } else if (ReferenceValueType.LANGUAGE.equals(value.getType())) {
            List<Language> current = languageRepository.findByCandidateId(candidateId);
            if (current.stream().anyMatch(l -> value.getId().equals(l.getLanguageId()))) return;
            int nextOrder = current.stream()
                    .mapToInt(l -> l.getDisplayOrder() == null ? 0 : l.getDisplayOrder())
                    .max().orElse(-1) + 1;
            languageRepository.save(Language.create(candidateId, value.getId(),
                    level != null ? level : DEFAULT_LANGUAGE_PROFICIENCY, nextOrder));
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
        return ReferenceValueAdminResponse.builder()
                .id(value.getId())
                .type(value.getType())
                .name(value.getName())
                .usageCount(usageCount(value))
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public List<ReferenceValueAdminResponse> getReferenceValues(String type, String keyword) {
        String normalized = requireSupportedType(type);
        return referenceValueRepository.searchByTypeAndKeyword(normalized, keyword == null ? "" : keyword.trim()).stream()
                .sorted(java.util.Comparator.comparing(ReferenceValue::getName, String.CASE_INSENSITIVE_ORDER))
                .map(this::toAdminResponse)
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
    public SuggestionResponse rejectSuggestion(Long adminId, Long suggestionId, String reviewNote) {
        ReferenceValueSuggestion suggestion = referenceValueSuggestionRepository.findById(suggestionId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đề xuất."));

        suggestion.reject(adminId, reviewNote);
        ReferenceValueSuggestion saved = referenceValueSuggestionRepository.save(suggestion);

        systemLogRepository.save(SystemLog.record(
                adminId, "REJECT_SUGGESTION",
                "Suggestion ID: " + suggestionId + ". Lý do: " + saved.getReviewNote()
        ));

        java.util.LinkedHashMap<Long, String> requesters = requestersOf(suggestion);
        String label = typeLabel(suggestion.getType());
        requesters.keySet().forEach(userId -> notifyOwner(
                userId, "Đề xuất " + label + " chưa được duyệt",
                "Đề xuất " + label + " \"" + suggestion.getName() + "\" của bạn chưa được duyệt.\n\nLý do: "
                        + saved.getReviewNote(),
                "/candidate/profile"));

        SuggestionResponse response = mapToSuggestionResponse(saved);
        response.setRequesterCount(requesters.size());
        return response;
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
    public PageResponse<UserResponse> getAllUsers(DomainPageable pageable) {
        DomainPage<User> page = userRepository.findAll(pageable);

        List<UserResponse> content = page.getContent().stream().map(user -> {
            String emailStr = user.getEmail() != null ? user.getEmail().value() : "Chưa cập nhật";

            String fullName = "Chưa cập nhật tên";
            if (user.getRole() != null) {
                if (user.getRole().name().equals("CANDIDATE")) {
                    fullName = candidateProfileRepository.findByUserId(user.getId())
                            .map(c -> c.getFullName()).orElse(fullName);
                } else if (user.getRole().name().equals("EMPLOYER")) {
                    fullName = companyProfileRepository.findByUserId(user.getId())
                            .map(c -> c.getCompanyName()).orElse(fullName);
                }
            }

            return UserResponse.builder()
                    .id(user.getId())
                    .email(emailStr)
                    .fullName(fullName)
                    .phone(user.getPhone() != null ? user.getPhone().value() : null)
                    .role(user.getRole())
                    .status(user.getStatus())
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
    public List<CompanyProfileResponse> getCompaniesByStatus(VerificationStatus status) {
        VerificationStatus effective = status != null ? status : VerificationStatus.PENDING;
        return companyProfileRepository.findByVerificationStatus(effective).stream()
                .map(profile -> CompanyProfileResponse.builder()
                        .id(profile.getId())
                        .userId(profile.getUserId())
                        .companyName(profile.getCompanyName())
                        .website(profile.getWebsite())
                        .description(profile.getDescription())
                        .logoUrl(profile.getLogoUrl())
                        .verificationStatus(profile.getVerificationStatus())
                        .rejectionReason(profile.getRejectionReason())
                        .likeCount(companyLikeRepository.countLikesByCompany(profile.getId()))
                        .isLiked(false)
                        .activeJobsCount((int) jobPostingRepository.countOpenJobsByCompany(
                                profile.getId(), java.time.LocalDateTime.now()))
                        .build())
                .collect(Collectors.toList());
    }

    @Override
    public void moderateCompany(Long adminId, Long companyId, boolean approve, String reason) {
        CompanyProfile company = companyProfileRepository.findById(companyId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy doanh nghiệp"));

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

    /**
     * Gửi email báo kết quả kiểm duyệt cho chủ tài khoản. Lỗi gửi mail chỉ ghi log:
     * kết quả duyệt đã lưu và nhà tuyển dụng vẫn thấy trên giao diện.
     */
    private void notifyOwner(Long userId, String subject, String message, String path) {
        String email = userRepository.findById(userId)
                .map(u -> u.getEmail() != null ? u.getEmail().value() : null)
                .orElse(null);
        if (email == null) return;
        String link = frontendBaseUrl.replaceAll("/+$", "") + path;
        try {
            emailSenderPort.send(email, "Worklify: " + subject,
                    "Xin chào,\n\n" + message + "\n\nXem chi tiết: " + link + "\n\nĐội ngũ Worklify");
        } catch (RuntimeException e) {
            log.warn("Không gửi được email kiểm duyệt cho userId={}", userId, e);
        }
    }
}