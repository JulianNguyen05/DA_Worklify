package com.worklify.application.job.service;

import com.worklify.application.common.dto.PageResponse;
import com.worklify.application.job.dto.JobPostingRequest;
import com.worklify.application.job.dto.JobPostingResponse;
import com.worklify.application.job.dto.SavedJobResponse;
import com.worklify.domain.common.DomainPageable;
import com.worklify.domain.job.model.JobPosting;
import com.worklify.domain.job.model.JobSearchFilter;

import java.util.List;

public interface JobService {
    JobPostingResponse createJobPosting(Long companyId, JobPostingRequest request);
    JobPostingResponse updateJobPosting(Long companyId, Long jobId, JobPostingRequest request);
    JobPostingResponse closeJobPosting(Long companyId, Long jobId);

    /** Gia hạn nộp hồ sơ cho tin đã duyệt, không cần duyệt lại. */
    JobPostingResponse extendJobDeadline(Long companyId, Long jobId, java.time.LocalDateTime newExpiresAt);

    /** Mở lại tin đã đóng với hạn nộp mới (tin đã từng được duyệt thì không phải duyệt lại). */
    JobPostingResponse reopenJob(Long companyId, Long jobId, java.time.LocalDateTime newExpiresAt);
    /** Chi tiết tin cho người xem (email null = khách). Tin chưa duyệt/bị từ chối chỉ chủ tin hoặc admin xem được. */
    JobPostingResponse getJobForViewer(Long jobId, String viewerEmail);
    PageResponse<JobPostingResponse> getJobsByCompany(Long companyId, DomainPageable pageable);
    /** Chuyển các tin đã đọc sẵn (vd kết quả xếp theo điểm) sang DTO, giữ nguyên thứ tự. */
    List<JobPostingResponse> toResponses(List<JobPosting> jobs);
    PageResponse<JobPostingResponse> searchJobs(JobSearchFilter filter, DomainPageable pageable);
    void saveJobForCandidate(Long candidateId, Long jobId);
    void unsaveJobForCandidate(Long candidateId, Long jobId);
    PageResponse<SavedJobResponse> getSavedJobsByCandidate(Long candidateId, DomainPageable pageable);
    List<Long> getSavedJobIds(Long candidateId);
    PageResponse<JobPostingResponse> getPublicJobsByCompany(Long companyId, DomainPageable pageable);
}
