package com.worklify.infrastructure.persistence.repository;

import com.worklify.domain.job.model.JobStatus;
import com.worklify.infrastructure.persistence.entity.JobPostingJpaEntity;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface JobPostingJpaRepository extends JpaRepository<JobPostingJpaEntity, Long> {

    /**
     * Công ty của tin j bị ẩn khỏi trang công khai: hồ sơ bị admin từ chối hoặc chủ tài khoản bị khoá.
     * Công ty đang chờ duyệt lại (sau khi sửa hồ sơ) vẫn giữ tin, vì trước đó đã được duyệt.
     */
    String HIDDEN_COMPANY = "SELECT 1 FROM CompanyProfileJpaEntity hc WHERE hc.id = j.companyId " +
            "AND (hc.verificationStatus = com.worklify.domain.employer.model.VerificationStatus.REJECTED " +
            "OR EXISTS (SELECT 1 FROM UserJpaEntity hu WHERE hu.id = hc.userId " +
            "AND hu.status = com.worklify.domain.auth.model.UserStatus.BANNED))";

    @Query(value = "SELECT id FROM job_postings WHERE id = :id FOR UPDATE", nativeQuery = true)
    Long lockById(@Param("id") Long id);

    // REQUIRES_NEW: đọc thường trong transaction chính sẽ chốt snapshot trước khi khoá (REPEATABLE READ)
    @org.springframework.transaction.annotation.Transactional(readOnly = true,
            propagation = org.springframework.transaction.annotation.Propagation.REQUIRES_NEW)
    @Query("SELECT j.companyId FROM JobPostingJpaEntity j WHERE j.id = :id")
    java.util.Optional<Long> findCompanyIdById(@Param("id") Long id);

    Page<JobPostingJpaEntity> findByCompanyIdOrderByCreatedAtDescIdDesc(Long companyId, Pageable pageable);

    List<JobPostingJpaEntity> findByStatus(JobStatus status);

    Page<JobPostingJpaEntity> findByStatusOrderByCreatedAtDescIdDesc(JobStatus status, Pageable pageable);

    List<JobPostingJpaEntity> findBySalaryMinIsNullAndSalaryMaxIsNullAndSalaryRangeIsNotNull();

    List<JobPostingJpaEntity> findByIndustryIsNull();

    /** Tin đang hiển thị trước khi có cột approved_at chắc chắn đã được duyệt: lấy mốc tạo tin. */
    @org.springframework.data.jpa.repository.Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE JobPostingJpaEntity j SET j.approvedAt = j.createdAt WHERE j.approvedAt IS NULL AND j.status = :status")
    int backfillApprovedAt(@Param("status") JobStatus status);

    /**
     * Tìm tin đang mở. Lọc lương theo giao của hai khoảng: tin [min, max] khớp yêu cầu [salaryMin, salaryMax]
     * khi max_tin >= salaryMin và min_tin <= salaryMax. Đầu khoảng null của tin coi như không giới hạn:
     * tin "từ 10 triệu" (max null) khớp mọi salaryMin, tin "lên đến 30 triệu" (min null) khớp mọi salaryMax.
     * Khi có lọc lương, tin không có lương dạng số (thoả thuận) bị loại.
     */
    @Query("SELECT j FROM JobPostingJpaEntity j WHERE j.status = :status " +
            "AND (j.expiresAt IS NULL OR j.expiresAt > :now) " +
            // Tin của công ty bị từ chối hoặc của nhà tuyển dụng bị khoá không hiện công khai
            "AND NOT EXISTS (" + HIDDEN_COMPANY + ") " +
            "AND (:keyword IS NULL OR LOWER(j.title) LIKE :keyword ESCAPE '!' " +
            "     OR LOWER(j.description) LIKE :keyword ESCAPE '!' " +
            "     OR LOWER(j.requirements) LIKE :keyword ESCAPE '!' " +
            "     OR EXISTS (SELECT 1 FROM CompanyProfileJpaEntity kc WHERE kc.id = j.companyId " +
            "         AND LOWER(kc.companyName) LIKE :keyword ESCAPE '!')) " +
            "AND (:location IS NULL OR LOWER(j.location) LIKE :location ESCAPE '!') " +
            "AND (:workType IS NULL OR j.workType = :workType) " +
            "AND (:industry IS NULL OR j.industry = :industry) " +
            "AND (:salaryMin IS NULL OR j.salaryMax >= :salaryMin OR (j.salaryMax IS NULL AND j.salaryMin IS NOT NULL)) " +
            "AND (:salaryMax IS NULL OR j.salaryMin <= :salaryMax OR (j.salaryMin IS NULL AND j.salaryMax IS NOT NULL)) " +
            // id làm khoá phụ để phân trang ổn định khi nhiều tin trùng createdAt
            "ORDER BY j.createdAt DESC, j.id DESC")
    Page<JobPostingJpaEntity> searchOpenJobs(@Param("keyword") String keyword,
                                             @Param("location") String location,
                                             @Param("workType") String workType,
                                             @Param("industry") String industry,
                                             @Param("salaryMin") Integer salaryMin,
                                             @Param("salaryMax") Integer salaryMax,
                                             @Param("status") JobStatus status,
                                             @Param("now") LocalDateTime now,
                                             Pageable pageable);

    @Query("SELECT j FROM JobPostingJpaEntity j WHERE j.companyId = :companyId AND j.status = :status " +
            "AND (j.expiresAt IS NULL OR j.expiresAt > :now) " +
            "AND NOT EXISTS (" + HIDDEN_COMPANY + ") " +
            "ORDER BY j.createdAt DESC, j.id DESC")
    Page<JobPostingJpaEntity> findOpenByCompany(@Param("companyId") Long companyId,
                                                @Param("status") JobStatus status,
                                                @Param("now") LocalDateTime now,
                                                Pageable pageable);

    @Query("SELECT j.companyId, COUNT(j) FROM JobPostingJpaEntity j WHERE j.companyId IN :ids AND j.status = :status " +
            "AND (j.expiresAt IS NULL OR j.expiresAt > :now) GROUP BY j.companyId")
    java.util.List<Object[]> countOpenGroupByCompany(@Param("ids") java.util.Collection<Long> ids,
                                                     @Param("status") JobStatus status,
                                                     @Param("now") LocalDateTime now);

    @Query("SELECT COUNT(j) FROM JobPostingJpaEntity j WHERE j.companyId = :companyId AND j.status = :status " +
            "AND (j.expiresAt IS NULL OR j.expiresAt > :now)")
    long countOpenByCompany(@Param("companyId") Long companyId,
                            @Param("status") JobStatus status,
                            @Param("now") LocalDateTime now);

    // Hạn mức tin của gói: tin chờ duyệt hoặc đang hiển thị, còn hạn nộp. Tin chờ duyệt đã quá hạn không bao giờ
    // hiện được (duyệt xong cũng hết hạn) nên không chiếm chỗ.
    @Query("SELECT COUNT(j) FROM JobPostingJpaEntity j WHERE j.companyId = :companyId " +
            "AND j.status IN (:pending, :active) AND (j.expiresAt IS NULL OR j.expiresAt > :now)")
    long countLiveByCompany(@Param("companyId") Long companyId,
                            @Param("pending") JobStatus pending,
                            @Param("active") JobStatus active,
                            @Param("now") LocalDateTime now);

    long countByStatus(JobStatus status);

    /** Tin ACTIVE đã quá hạn nộp (vẫn ACTIVE trong DB nhưng không còn nhận hồ sơ). */
    @Query("SELECT COUNT(j) FROM JobPostingJpaEntity j WHERE j.status = com.worklify.domain.job.model.JobStatus.ACTIVE " +
            "AND j.expiresAt IS NOT NULL AND j.expiresAt <= :now")
    long countActiveExpired(@Param("now") LocalDateTime now);

    /** Tin đang mở với khách: cùng điều kiện với searchOpenJobs (ACTIVE, còn hạn, công ty không bị ẩn). */
    @Query("SELECT COUNT(j) FROM JobPostingJpaEntity j WHERE j.status = com.worklify.domain.job.model.JobStatus.ACTIVE " +
            "AND (j.expiresAt IS NULL OR j.expiresAt > :now) AND NOT EXISTS (" + HIDDEN_COMPANY + ")")
    long countPublicOpen(@Param("now") LocalDateTime now);

    long countByCompanyId(Long companyId);

    @Query("SELECT j.createdAt FROM JobPostingJpaEntity j WHERE j.createdAt >= :since")
    List<LocalDateTime> findCreatedAtSince(@Param("since") LocalDateTime since);
}
