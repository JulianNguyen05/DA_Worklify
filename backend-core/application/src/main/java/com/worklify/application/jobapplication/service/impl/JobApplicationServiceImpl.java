package com.worklify.application.jobapplication.service.impl;

import com.worklify.application.common.dto.PageResponse;
import com.worklify.application.jobapplication.dto.ApplicationRequest;
import com.worklify.application.jobapplication.dto.ApplicationResponse;
import com.worklify.application.jobapplication.dto.EmployerDashboardResponse;
import com.worklify.application.jobapplication.dto.InterviewDto;
import com.worklify.application.jobapplication.service.JobApplicationService;
import com.worklify.domain.application.model.Application;
import com.worklify.domain.application.model.ApplicationStatus;
import com.worklify.domain.application.repository.ApplicationRepository;
import com.worklify.domain.auth.model.User;
import com.worklify.domain.auth.repository.UserRepository;
import com.worklify.domain.candidate.model.CandidateProfile;
import com.worklify.domain.candidate.model.CvDocument;
import com.worklify.domain.candidate.repository.CandidateProfileRepository;
import com.worklify.domain.candidate.repository.CvDocumentRepository;
import com.worklify.domain.common.DomainPage;
import com.worklify.domain.common.DomainPageable;
import com.worklify.domain.employer.model.CompanyProfile;
import com.worklify.domain.employer.repository.CompanyProfileRepository;
import com.worklify.domain.interview.model.Interview;
import com.worklify.domain.interview.repository.InterviewRepository;
import com.worklify.domain.job.model.JobPosting;
import com.worklify.domain.job.model.JobStatus;
import com.worklify.domain.job.repository.JobPostingRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.worklify.application.common.exception.ForbiddenOperationException;
import com.worklify.application.common.exception.ResourceNotFoundException;

import java.time.LocalDateTime;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class JobApplicationServiceImpl implements JobApplicationService {

    private final ApplicationRepository applicationRepository;
    private final JobPostingRepository jobPostingRepository;
    private final CompanyProfileRepository companyProfileRepository;
    private final CvDocumentRepository cvDocumentRepository;
    private final UserRepository userRepository;
    private final CandidateProfileRepository candidateProfileRepository;
    private final ApplicationStatusNotifier statusNotifier;
    private final InterviewRepository interviewRepository;

    @Override
    public ApplicationResponse applyJob(Long candidateId, ApplicationRequest request) {
        if (request.getJobId() == null || request.getCvId() == null) {
            throw new IllegalArgumentException("Vui lòng chọn tin tuyển dụng và CV để ứng tuyển.");
        }
        // Khoá tin trước mọi truy vấn khác: tin bị đóng/sửa/ẩn đúng lúc nộp thì đơn không lọt vào
        jobPostingRepository.lockById(request.getJobId());
        JobPosting jobPosting = jobPostingRepository.findById(request.getJobId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tin tuyển dụng tương ứng"));

        if (jobPosting.getStatus() != JobStatus.ACTIVE || companyProfileRepository.isHiddenFromPublic(jobPosting.getCompanyId())) {
            throw new IllegalArgumentException("Tin tuyển dụng hiện tại không còn hoạt động hoặc đã đóng");
        }
        if (!jobPosting.isOpenForApplications(LocalDateTime.now())) {
            throw new IllegalArgumentException("Tin tuyển dụng đã hết hạn nộp hồ sơ");
        }
        // Nộp lại được khi đơn gần nhất đã rút hoặc bị từ chối, tối đa MAX_ATTEMPTS_PER_JOB lần mỗi tin
        var latest = applicationRepository.findLatestByCandidateIdAndJobId(candidateId, request.getJobId());
        if (latest.isPresent() && !latest.get().getStatus().allowsReapply()) {
            throw new IllegalStateException("Bạn đã ứng tuyển tin này rồi, hãy theo dõi trạng thái trong mục Việc đã ứng tuyển.");
        }
        int previousAttempts = applicationRepository.countByCandidateIdAndJobId(candidateId, request.getJobId());
        if (previousAttempts >= Application.MAX_ATTEMPTS_PER_JOB) {
            throw new IllegalStateException("Bạn đã nộp hồ sơ vào tin này " + Application.MAX_ATTEMPTS_PER_JOB
                    + " lần nên không nộp thêm được nữa.");
        }

        // CV phải thuộc hồ sơ của chính ứng viên (cv_documents.candidate_id = candidate_profiles.id)
        CandidateProfile profile = candidateProfileRepository.findByUserId(candidateId)
                .orElseThrow(() -> new IllegalArgumentException("Vui lòng tạo hồ sơ ứng viên trước khi ứng tuyển."));
        CvDocument cv = cvDocumentRepository.findById(request.getCvId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy CV đã chọn"));
        if (!profile.getId().equals(cv.getCandidateId())) {
            throw new ForbiddenOperationException("CV đã chọn không thuộc về bạn.");
        }

        String coverLetter = request.getCoverLetter();
        if (coverLetter != null && coverLetter.length() > 5000) {
            throw new IllegalArgumentException("Thư giới thiệu tối đa 5000 ký tự.");
        }

        Application application = Application.createNew(
                request.getJobId(),
                request.getCvId(),
                candidateId,
                coverLetter,
                previousAttempts + 1
        );
        // Hai request nộp cùng lúc trùng attempt_no → khoá unique → DataIntegrityViolationException → 409
        Application saved = applicationRepository.save(application);
        statusNotifier.notifyEmployer(saved, jobPosting, profile.getFullName());
        return mapToResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ApplicationResponse> getApplicationsByCandidate(Long candidateId, DomainPageable pageable) {
        DomainPage<Application> page = applicationRepository.findByCandidateId(candidateId, pageable);
        return mapToPageResponse(page);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ApplicationResponse> getApplicationsForReviewBoard(Long jobId, DomainPageable pageable) {
        DomainPage<Application> page = applicationRepository.findByJobId(jobId, pageable);
        return mapToPageResponse(page);
    }

    @Override
    public ApplicationResponse updateApplicationStatus(Long companyId, Long applicationId, ApplicationStatus status, String note) {
        Application application = applicationRepository.findById(applicationId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn ứng tuyển"));

        JobPosting jobPosting = jobPostingRepository.findById(application.getJobId())
                .orElseThrow(() -> new ResourceNotFoundException("Tin tuyển dụng liên kết không tồn tại"));

        if (!jobPosting.getCompanyId().equals(companyId)) {
            throw new ForbiddenOperationException("Bạn không có quyền thay đổi trạng thái đơn ứng tuyển của công việc này");
        }

        // Mời phỏng vấn phải kèm lịch để ứng viên xác nhận được (InterviewService.schedule)
        if (status == ApplicationStatus.INTERVIEW_SCHEDULED) {
            throw new IllegalArgumentException("Vui lòng đặt lịch phỏng vấn (ngày giờ, hình thức) để mời ứng viên.");
        }
        ApplicationStatus previous = application.getStatus();
        application.updateStatus(status, note); // kiểm tra đúng quy trình, sai thì IllegalStateException → 409
        // UPDATE có điều kiện: hai request đổi cùng một đơn thì chỉ request đầu được ghi và gửi email,
        // request sau nhận 409 thay vì ghi đè và gửi thêm một email mâu thuẫn.
        if (!applicationRepository.updateStatusIfCurrent(application, previous)) {
            throw new IllegalStateException("Đơn ứng tuyển vừa được cập nhật ở nơi khác, vui lòng tải lại trang.");
        }
        Application saved = application;
        ApplicationResponse response = mapToResponse(saved);
        statusNotifier.notifyCandidate(saved, response.getJobTitle(), response.getCompanyName());
        return response;
    }

    @Override
    @Transactional(readOnly = true)
    public ApplicationResponse getApplicationById(Long id) {
        Application application = applicationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn ứng tuyển"));
        return mapToResponse(application);
    }

    @Override
    public void withdrawApplication(Long candidateId, Long applicationId) {
        Application application = applicationRepository.findById(applicationId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn ứng tuyển"));
        if (!application.getCandidateId().equals(candidateId)) {
            throw new ForbiddenOperationException("Bạn không thể rút đơn của người khác.");
        }
        // Không xoá: giữ làm lịch sử (WITHDRAWN), NTD không còn thấy đơn này.
        // UPDATE có điều kiện PENDING: NTD vừa xem đơn cùng lúc thì báo 409 thay vì rút mất đơn đã được xử lý.
        LocalDateTime now = LocalDateTime.now();
        application.withdraw(now);
        if (!applicationRepository.withdrawIfPending(applicationId, now)) {
            throw new IllegalStateException("Nhà tuyển dụng vừa xem xét hồ sơ này nên không rút được nữa. Vui lòng tải lại trang.");
        }
    }

    @Override
    @Transactional(readOnly = true)
    public EmployerDashboardResponse getEmployerDashboard(Long employerUserId, int recentLimit) {
        var company = companyProfileRepository.findByUserId(employerUserId)
                .orElseThrow(() -> new com.worklify.application.common.exception.ResourceNotFoundException(
                        "Bạn chưa tạo hồ sơ công ty."));
        Long companyId = company.getId();

        java.util.Map<ApplicationStatus, Long> byStatus = new java.util.EnumMap<>(ApplicationStatus.class);
        for (ApplicationStatus s : ApplicationStatus.values()) {
            if (s != ApplicationStatus.WITHDRAWN) { // NTD không thấy đơn đã rút
                byStatus.put(s, 0L);
            }
        }
        byStatus.putAll(applicationRepository.countByCompanyIdGroupByStatus(companyId));
        long total = byStatus.values().stream().mapToLong(Long::longValue).sum();

        int limit = Math.max(1, Math.min(recentLimit, 20));
        var recent = applicationRepository.findByCompanyId(companyId, new com.worklify.domain.common.SearchPageable(0, limit))
                .getContent();
        LookupCache cache = prefetch(recent);
        var recentResponses = recent.stream().map(app -> mapToResponse(app, cache)).toList();

        return EmployerDashboardResponse.builder()
                .companyId(companyId)
                .totalJobs(jobPostingRepository.countByCompanyId(companyId))
                .openJobs(jobPostingRepository.countOpenJobsByCompany(companyId, java.time.LocalDateTime.now()))
                .totalApplications(total)
                .applicationsByStatus(byStatus)
                .recentApplications(recentResponses)
                .build();
    }

    private ApplicationResponse mapToResponse(Application app) {
        return mapToResponse(app, prefetch(java.util.List.of(app)));
    }

    /**
     * Dữ liệu kèm theo của một trang đơn (tin, công ty, CV, hồ sơ và tài khoản ứng viên, lịch phỏng vấn), mỗi loại lấy bằng
     * một truy vấn cho cả trang thay vì truy vấn lại cho từng đơn.
     */
    private record LookupCache(java.util.Map<Long, JobPosting> jobs,
                               java.util.Map<Long, CompanyProfile> companies,
                               java.util.Map<Long, CvDocument> cvs,
                               java.util.Map<Long, CandidateProfile> candidatesByUserId,
                               java.util.Map<Long, User> users,
                               java.util.Map<Long, Interview> interviews) {
    }

    private LookupCache prefetch(java.util.Collection<Application> apps) {
        java.util.Map<Long, JobPosting> jobs = jobPostingRepository.findAllByIds(
                apps.stream().map(Application::getJobId).filter(java.util.Objects::nonNull).collect(Collectors.toSet()));
        java.util.Set<Long> candidateIds = apps.stream().map(Application::getCandidateId)
                .filter(java.util.Objects::nonNull).collect(Collectors.toSet());
        return new LookupCache(
                jobs,
                companyProfileRepository.findAllByIds(
                        jobs.values().stream().map(JobPosting::getCompanyId).collect(Collectors.toSet())),
                cvDocumentRepository.findAllByIds(
                        apps.stream().map(Application::getCvId).filter(java.util.Objects::nonNull).collect(Collectors.toSet())),
                candidateProfileRepository.findAllByUserIds(candidateIds),
                userRepository.findAllByIds(candidateIds),
                interviewRepository.findAllByApplicationIds(
                        apps.stream().map(Application::getId).filter(java.util.Objects::nonNull).collect(Collectors.toSet())));
    }

    private ApplicationResponse mapToResponse(Application app, LookupCache cache) {
        JobPosting job = cache.jobs().get(app.getJobId());
        String jobTitle = (job != null) ? job.getTitle() : null;

        String companyName = null;
        String companyLogo = null;
        if (job != null) {
            CompanyProfile company = cache.companies().get(job.getCompanyId());
            if (company != null) {
                companyName = company.getCompanyName();
                companyLogo = company.getLogoUrl();
            }
        }

        CvDocument cv = (app.getCvId() != null) ? cache.cvs().get(app.getCvId()) : null;
        String cvFileName = (cv != null) ? cv.getFileName() : null;

        String candidateName = null;
        String candidatePhone = null;
        String candidateEmail = null;

        if (app.getCandidateId() != null) {
            CandidateProfile candidate = cache.candidatesByUserId().get(app.getCandidateId());
            if (candidate != null) {
                candidateName = candidate.getFullName();
                candidatePhone = candidate.getPhone();
            }

            User user = cache.users().get(app.getCandidateId());
            if (user != null && user.getEmail() != null) {
                candidateEmail = user.getEmail().value();
            }
        }

        return ApplicationResponse.builder()
                .id(app.getId())
                .jobId(app.getJobId())
                .cvId(app.getCvId())
                .candidateId(app.getCandidateId())
                .coverLetter(app.getCoverLetter())
                .status(app.getStatus())
                .appliedAt(app.getAppliedAt())
                .statusNote(app.getStatusNote())
                .statusUpdatedAt(app.getStatusUpdatedAt())
                .attemptNo(app.getAttemptNo())
                .withdrawnAt(app.getWithdrawnAt())
                .interview(InterviewDto.from(cache.interviews().get(app.getId())))
                .jobTitle(jobTitle)
                .companyName(companyName)
                .companyLogo(companyLogo)
                .cvFileName(cvFileName)
                .candidateName(candidateName)
                .candidateEmail(candidateEmail)
                .candidatePhone(candidatePhone)
                .nextStatuses(app.getStatus().nextStatuses())
                .build();
    }

    private PageResponse<ApplicationResponse> mapToPageResponse(DomainPage<Application> page) {
        LookupCache cache = prefetch(page.getContent());
        return PageResponse.<ApplicationResponse>builder()
                .content(page.getContent().stream()
                        .map(app -> mapToResponse(app, cache))
                        .collect(Collectors.toList()))
                .totalElements(page.getTotalElements())
                .totalPages(page.getTotalPages())
                .pageNumber(page.getPageNumber())
                .pageSize(page.getPageSize())
                .build();
    }
}
