package com.worklify.application.job.service.impl;

import com.worklify.application.common.dto.PageResponse;
import com.worklify.application.common.exception.ForbiddenOperationException;
import com.worklify.application.common.exception.ResourceNotFoundException;
import com.worklify.application.common.security.AccessControlService;
import com.worklify.application.job.dto.JobPostingRequest;
import com.worklify.application.job.dto.JobPostingResponse;
import com.worklify.application.job.dto.SavedJobResponse;
import com.worklify.application.job.service.JobService;
import com.worklify.domain.auth.model.Role;
import com.worklify.domain.auth.repository.UserRepository;
import com.worklify.domain.common.DomainPage;
import com.worklify.domain.common.DomainPageable;
import com.worklify.domain.employer.model.CompanyProfile;
import com.worklify.domain.employer.model.VerificationStatus;
import com.worklify.domain.employer.repository.CompanyProfileRepository;
import com.worklify.domain.job.model.JobPosting;
import com.worklify.domain.job.model.JobSearchFilter;
import com.worklify.domain.job.model.JobStatus;
import com.worklify.domain.job.model.SavedJob;
import com.worklify.domain.job.repository.JobPostingRepository;
import com.worklify.domain.job.repository.SavedJobRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class JobServiceImpl implements JobService {

    private final JobPostingRepository jobPostingRepository;
    private final SavedJobRepository savedJobRepository;
    private final CompanyProfileRepository companyProfileRepository;
    private final UserRepository userRepository;
    private final AccessControlService accessControlService;
    private final com.worklify.application.subscription.PlanGuard planGuard;
    private final com.worklify.domain.application.repository.ApplicationRepository applicationRepository;
    private final com.worklify.application.jobalert.service.JobAlertService jobAlertService;

    @Override
    public JobPostingResponse createJobPosting(Long companyId, JobPostingRequest request) {
        companyProfileRepository.lockById(companyId); // nhiều request cùng lúc không vượt hạn mức tin đang mở
        CompanyProfile company = companyProfileRepository.findById(companyId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ doanh nghiệp."));
        if (!company.isApproved()) {
            throw new ForbiddenOperationException(company.getVerificationStatus() == VerificationStatus.REJECTED
                    ? "Hồ sơ doanh nghiệp đã bị từ chối, vui lòng cập nhật hồ sơ để được duyệt lại trước khi đăng tin."
                    : "Hồ sơ doanh nghiệp đang chờ admin duyệt, bạn có thể đăng tin sau khi được duyệt.");
        }

        requireOpenJobRoom(company);

        JobPosting job = JobPosting.createNewJob(
                companyId,
                request.getTitle(),
                request.getDescription(),
                request.getRequirements(),
                request.getSalaryRange(),
                request.getSalaryMin(),
                request.getSalaryMax(),
                request.getLocation(),
                request.getWorkType(),
                request.getExpiresAt()
        );
        applyIndustry(job, request.getIndustry(), company);
        return mapToResponse(jobPostingRepository.save(job));
    }

    /** Lĩnh vực chọn trong form; để trống thì lấy theo lĩnh vực của công ty (nếu quy đổi được). */
    private void applyIndustry(JobPosting job, String industry, CompanyProfile company) {
        job.changeIndustry(industry);
        if (job.getIndustry() == null && company != null) {
            job.backfillIndustryFromCompany(company.getIndustry());
        }
    }

    @Override
    public JobPostingResponse updateJobPosting(Long companyId, Long jobId, JobPostingRequest request) {
        companyProfileRepository.lockById(companyId); // nhiều request cùng lúc không vượt hạn mức tin đang mở
        jobPostingRepository.lockById(jobId);
        JobPosting job = findOwnedJob(companyId, jobId);
        CompanyProfile company = requireCompanyNotRejected(companyId);
        // Tin bị từ chối / đã đóng / đã hết hạn (kể cả đang chờ duyệt) không chiếm hạn mức; sửa xong là chiếm lại
        if (company != null && !job.countsTowardOpenLimit(LocalDateTime.now())) {
            requireOpenJobRoom(company);
        }
        job.updateDetails(
                request.getTitle(),
                request.getDescription(),
                request.getRequirements(),
                request.getSalaryRange(),
                request.getSalaryMin(),
                request.getSalaryMax(),
                request.getLocation(),
                request.getWorkType(),
                request.getExpiresAt()
        );
        applyIndustry(job, request.getIndustry(), company);
        return mapToResponse(jobPostingRepository.save(job));
    }

    @Override
    public JobPostingResponse closeJobPosting(Long companyId, Long jobId) {
        companyProfileRepository.lockById(companyId); // cùng thứ tự khoá với sửa tin, duyệt tin
        jobPostingRepository.lockById(jobId);
        JobPosting job = findOwnedJob(companyId, jobId);
        job.closeJob();
        return mapToResponse(jobPostingRepository.save(job));
    }

    /**
     * Công ty bị admin từ chối thì tin của họ bị ẩn, nên không cho sửa (gửi duyệt lại) hay gia hạn tin
     * cho tới khi hồ sơ được duyệt lại. Công ty đang chờ duyệt lại vẫn sửa tin được.
     */
    private CompanyProfile requireCompanyNotRejected(Long companyId) {
        CompanyProfile company = companyProfileRepository.findById(companyId).orElse(null);
        if (company != null && company.getVerificationStatus() == VerificationStatus.REJECTED) {
            throw new ForbiddenOperationException(
                    "Hồ sơ doanh nghiệp đã bị từ chối, vui lòng cập nhật hồ sơ để được duyệt lại trước khi sửa hoặc gia hạn tin.");
        }
        return company;
    }

    /** Số tin đang mở (chờ duyệt + đang hiển thị) bị giới hạn theo gói (OPEN_JOB_LIMIT). */
    private void requireOpenJobRoom(CompanyProfile company) {
        planGuard.requireRoomFor(company.getUserId(), com.worklify.application.subscription.PlanFeature.OPEN_JOB_LIMIT,
                jobPostingRepository.countLiveJobsByCompany(company.getId(), LocalDateTime.now()));
    }

    @Override
    public JobPostingResponse extendJobDeadline(Long companyId, Long jobId, LocalDateTime newExpiresAt) {
        companyProfileRepository.lockById(companyId); // nhiều request cùng lúc không vượt hạn mức tin đang mở
        jobPostingRepository.lockById(jobId);
        JobPosting job = findOwnedJob(companyId, jobId);
        CompanyProfile company = requireCompanyNotRejected(companyId);
        LocalDateTime now = LocalDateTime.now();
        // Tin đã quá hạn không còn được tính vào số tin đang mở: gia hạn là mở lại một tin, phải còn chỗ trong gói
        if (company != null && !job.isOpenForApplications(now)) {
            requireOpenJobRoom(company);
        }
        job.extendDeadline(newExpiresAt, now);
        return mapToResponse(jobPostingRepository.save(job));
    }

    @Override
    public JobPostingResponse reopenJob(Long companyId, Long jobId, LocalDateTime newExpiresAt) {
        companyProfileRepository.lockById(companyId); // nhiều request cùng lúc không vượt hạn mức tin đang mở
        jobPostingRepository.lockById(jobId);
        JobPosting job = findOwnedJob(companyId, jobId);
        CompanyProfile company = companyProfileRepository.findById(companyId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ doanh nghiệp."));
        // Công ty chưa được duyệt / bị từ chối / chủ bị khoá thì tin không hiện ra được, không cho mở lại
        if (!company.isApproved() || companyProfileRepository.isHiddenFromPublic(companyId)) {
            throw new ForbiddenOperationException(
                    "Hồ sơ doanh nghiệp cần được duyệt trước khi mở lại tin tuyển dụng.");
        }
        // Tin đóng không tính vào hạn mức; mở lại (dù hiện ngay hay chờ duyệt) đều chiếm một chỗ
        requireOpenJobRoom(company);
        boolean needsReview = job.reopen(newExpiresAt, LocalDateTime.now());
        JobPosting saved = jobPostingRepository.save(job);
        // Cần duyệt lại thì admin duyệt mới báo; ứng viên từng được báo tin này không bị báo lần nữa
        if (!needsReview) {
            jobAlertService.jobOpened(jobId);
        }
        return mapToResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public JobPostingResponse getJobForViewer(Long jobId, String viewerEmail) {
        JobPosting job = jobPostingRepository.findById(jobId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tin tuyển dụng"));

        JobPostingResponse response = mapToResponse(job);
        if (isAdmin(viewerEmail) || accessControlService.ownsJob(jobId, viewerEmail)) {
            return response;
        }
        // Người ngoài chỉ xem được tin đang hiển thị, hoặc đã đóng sau khi được duyệt (ứng viên đã nộp vẫn xem được tin
        // đã đóng). Tin của công ty bị từ chối hoặc của nhà tuyển dụng bị khoá cũng ẩn.
        boolean companyHidden = companyProfileRepository.isHiddenFromPublic(job.getCompanyId());
        boolean applied = !job.isPubliclyViewable() && !companyHidden && hasApplied(jobId, viewerEmail);
        boolean visible = !companyHidden && (job.isPubliclyViewable() || (job.getStatus() == JobStatus.CLOSED && applied));
        if (!visible) {
            if (applied) { // nội dung mới chưa duyệt nên không cho xem, nhưng nói rõ để ứng viên không tưởng mất đơn
                throw new ResourceNotFoundException(
                        "Nhà tuyển dụng đang cập nhật tin này nên tin tạm ẩn. Hồ sơ bạn đã nộp vẫn được giữ.");
            }
            throw new ResourceNotFoundException("Không tìm thấy tin tuyển dụng");
        }
        response.setRejectionReason(null); // trao đổi giữa admin và nhà tuyển dụng
        return response;
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<JobPostingResponse> getJobsByCompany(Long companyId, DomainPageable pageable) {
        PageResponse<JobPostingResponse> response = mapToPageResponse(jobPostingRepository.findByCompanyId(companyId, pageable));
        // Đếm đơn của cả trang trong một truy vấn
        java.util.Map<Long, Long> counts = applicationRepository.countByJobIds(
                response.getContent().stream().map(JobPostingResponse::getId).toList());
        response.getContent().forEach(job -> job.setApplicationCount(counts.getOrDefault(job.getId(), 0L)));
        return response;
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<JobPostingResponse> searchJobs(JobSearchFilter filter, DomainPageable pageable) {
        return mapToPageResponse(jobPostingRepository.searchOpenJobs(filter, LocalDateTime.now(), pageable));
    }

    @Override
    @Transactional(readOnly = true)
    public java.util.List<JobPostingResponse> toResponses(java.util.List<JobPosting> jobs) {
        java.util.Map<Long, CompanyProfile> companies = companiesOf(jobs);
        return jobs.stream().map(job -> mapToResponse(job, companies.get(job.getCompanyId()))).toList();
    }

    @Override
    public void saveJobForCandidate(Long candidateId, Long jobId) {
        JobPosting job = jobPostingRepository.findById(jobId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tin tuyển dụng"));

        // Lưu lại lần nữa coi như thành công (idempotent), không báo lỗi
        if (savedJobRepository.findByCandidateIdAndJobId(candidateId, jobId).isPresent()) {
            return;
        }
        // Tin của công ty bị từ chối / NTD bị khoá thì người ngoài không thấy: trả 404 như trang chi tiết tin
        if (companyProfileRepository.isHiddenFromPublic(job.getCompanyId())) {
            throw new ResourceNotFoundException("Không tìm thấy tin tuyển dụng");
        }
        if (!job.isOpenForApplications(LocalDateTime.now())) {
            throw new IllegalArgumentException("Tin tuyển dụng đã hết hạn hoặc không còn nhận hồ sơ nên không lưu được.");
        }
        // INSERT IGNORE: hai lần bấm gửi cùng lúc không thành lỗi trùng khoá (409)
        savedJobRepository.saveIfAbsent(candidateId, jobId);
    }

    @Override
    public void unsaveJobForCandidate(Long candidateId, Long jobId) {
        savedJobRepository.findByCandidateIdAndJobId(candidateId, jobId)
                .ifPresent(savedJobRepository::delete);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<SavedJobResponse> getSavedJobsByCandidate(Long candidateId, DomainPageable pageable) {
        DomainPage<SavedJob> page = savedJobRepository.findByCandidateId(candidateId, pageable);
        // Lấy tin và công ty của cả trang bằng vài truy vấn thay vì 2 truy vấn cho mỗi tin đã lưu
        java.util.Map<Long, JobPosting> jobs = jobPostingRepository.findAllByIds(
                page.getContent().stream().map(SavedJob::getJobId).collect(Collectors.toSet()));
        java.util.Map<Long, CompanyProfile> companies = companiesOf(jobs.values());
        java.util.Set<Long> hiddenCompanies = companies.isEmpty() ? java.util.Set.of()
                : companyProfileRepository.findHiddenFromPublic(companies.keySet());

        return PageResponse.<SavedJobResponse>builder()
                .content(page.getContent().stream()
                        .map(saved -> {
                            // Cùng luật với trang chi tiết tin: NTD sửa tin đã lưu thì nội dung mới chưa duyệt không lộ ra đây
                            JobPosting job = jobs.get(saved.getJobId());
                            boolean visible = job != null && job.isPubliclyViewable()
                                    && !hiddenCompanies.contains(job.getCompanyId());
                            JobPostingResponse jobResponse = visible
                                    ? mapToResponse(job, companies.get(job.getCompanyId())) : null;
                            return SavedJobResponse.builder()
                                    .id(saved.getId())
                                    .candidateId(saved.getCandidateId())
                                    .jobId(saved.getJobId())
                                    .job(jobResponse)
                                    .savedAt(saved.getSavedAt())
                                    .build();
                        })
                        .collect(Collectors.toList()))
                .totalElements(page.getTotalElements())
                .totalPages(page.getTotalPages())
                .pageNumber(page.getPageNumber())
                .pageSize(page.getPageSize())
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public List<Long> getSavedJobIds(Long candidateId) {
        return savedJobRepository.findJobIdsByCandidateId(candidateId);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<JobPostingResponse> getPublicJobsByCompany(Long companyId, DomainPageable pageable) {
        // Chỉ tin đang mở và còn hạn cho trang công khai
        return mapToPageResponse(jobPostingRepository.findOpenJobsByCompany(companyId, LocalDateTime.now(), pageable));
    }

    // ====================================================
    // PRIVATE HELPERS
    // ====================================================

    private JobPosting findOwnedJob(Long companyId, Long jobId) {
        JobPosting job = jobPostingRepository.findById(jobId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tin tuyển dụng"));
        if (!job.getCompanyId().equals(companyId)) {
            throw new ForbiddenOperationException("Bạn không có quyền thao tác trên tin tuyển dụng này");
        }
        return job;
    }

    private boolean hasApplied(Long jobId, String email) {
        return email != null && userRepository.findByEmail(email)
                .flatMap(u -> applicationRepository.findLatestByCandidateIdAndJobId(u.getId(), jobId))
                .isPresent();
    }

    private boolean isAdmin(String email) {
        return email != null && userRepository.findByEmail(email)
                .map(u -> u.getRole() == Role.ADMIN)
                .orElse(false);
    }

    private JobPostingResponse mapToResponse(JobPosting job) {
        return mapToResponse(job, companyProfileRepository.findById(job.getCompanyId()).orElse(null));
    }

    private java.util.Map<Long, CompanyProfile> companiesOf(java.util.Collection<JobPosting> jobs) {
        return companyProfileRepository.findAllByIds(
                jobs.stream().map(JobPosting::getCompanyId).collect(Collectors.toSet()));
    }

    private JobPostingResponse mapToResponse(JobPosting job, CompanyProfile companyProfile) {
        String companyName = companyProfile != null ? companyProfile.getCompanyName() : null;
        String logoUrl = companyProfile != null ? companyProfile.getLogoUrl() : null;

        return JobPostingResponse.builder()
                .id(job.getId())
                .companyId(job.getCompanyId())
                .companyName(companyName)
                .logoUrl(logoUrl)
                .companyPageAvailable(companyProfile != null && companyProfile.isApproved())
                .title(job.getTitle())
                .description(job.getDescription())
                .requirements(job.getRequirements())
                .salaryRange(job.getSalaryRange())
                .salaryMin(job.getSalaryMin())
                .salaryMax(job.getSalaryMax())
                .location(job.getLocation())
                .workType(job.getWorkType())
                .industry(job.getIndustry())
                .status(job.getStatus())
                .rejectionReason(job.getRejectionReason())
                .createdAt(job.getCreatedAt())
                .expiresAt(job.getExpiresAt())
                .openForApplications(job.isOpenForApplications(LocalDateTime.now()))
                .build();
    }

    private PageResponse<JobPostingResponse> mapToPageResponse(DomainPage<JobPosting> page) {
        java.util.Map<Long, CompanyProfile> companies = companiesOf(page.getContent());
        return PageResponse.<JobPostingResponse>builder()
                .content(page.getContent().stream()
                        .map(job -> mapToResponse(job, companies.get(job.getCompanyId())))
                        .collect(Collectors.toList()))
                .totalElements(page.getTotalElements())
                .totalPages(page.getTotalPages())
                .pageNumber(page.getPageNumber())
                .pageSize(page.getPageSize())
                .build();
    }
}
