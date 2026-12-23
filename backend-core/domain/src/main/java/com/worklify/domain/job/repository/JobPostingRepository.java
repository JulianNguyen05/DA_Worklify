package com.worklify.domain.job.repository;
import com.worklify.domain.common.DomainPage;
import com.worklify.domain.common.DomainPageable;
import com.worklify.domain.job.model.JobPosting;
import com.worklify.domain.job.model.JobSearchFilter;
import com.worklify.domain.job.model.JobStatus;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
public interface JobPostingRepository {
    JobPosting save(JobPosting jobPosting);
    Optional<JobPosting> findById(Long id);
    /**
     * Khoá dòng tin tới hết transaction, để NTD sửa và admin duyệt cùng lúc không ghi đè nhau; phải gọi trước mọi
     * truy vấn thường và luôn khoá công ty của tin trước (ngược thứ tự thì deadlock).
     */
    void lockById(Long id);
    /** Công ty của tin (không đổi), đọc ngoài transaction hiện tại để còn khoá được dòng công ty đầu tiên. */
    Optional<Long> findCompanyIdById(Long id);
    /** Tin theo id, một truy vấn cho cả trang. Danh sách rỗng → map rỗng, không truy vấn. */
    java.util.Map<Long, JobPosting> findAllByIds(java.util.Collection<Long> ids);
    DomainPage<JobPosting> findByCompanyId(Long companyId, DomainPageable pageable);
    /** Tin ACTIVE, chưa hết hạn tại thời điểm now, khớp bộ lọc; mới nhất trước. */
    DomainPage<JobPosting> searchOpenJobs(JobSearchFilter filter, LocalDateTime now, DomainPageable pageable);
    List<JobPosting> findByStatus(JobStatus status);

    /** Tin theo trạng thái, mới nhất trước (danh sách kiểm duyệt của admin). */
    DomainPage<JobPosting> findByStatus(JobStatus status, DomainPageable pageable);
    long countByStatus(JobStatus status);
    /** Tin ACTIVE đã quá hạn nộp. */
    long countActiveExpired(LocalDateTime now);
    /** Tin đang mở với khách (ACTIVE, còn hạn, công ty không bị từ chối, chủ không bị khoá) — khớp trang tìm việc. */
    long countPublicOpen(LocalDateTime now);
    /** Thời điểm đăng của các tin tạo từ `since` trở đi (dùng cho biểu đồ hoạt động ở dashboard admin). */
    List<LocalDateTime> findCreatedAtSince(LocalDateTime since);
    /** Tin ACTIVE, chưa hết hạn của một công ty. */
    DomainPage<JobPosting> findOpenJobsByCompany(Long companyId, LocalDateTime now, DomainPageable pageable);
    long countOpenJobsByCompany(Long companyId, LocalDateTime now);

    /** companyId → số tin đang nhận hồ sơ, một truy vấn cho nhiều công ty. */
    java.util.Map<Long, Long> countOpenJobsByCompanies(java.util.Collection<Long> companyIds, LocalDateTime now);
    /** Tin đang chiếm hạn mức của gói: chờ duyệt hoặc đang hiển thị chưa hết hạn. */
    long countLiveJobsByCompany(Long companyId, LocalDateTime now);
    /** Tổng số tin của một công ty (mọi trạng thái). */
    long countByCompanyId(Long companyId);
}
