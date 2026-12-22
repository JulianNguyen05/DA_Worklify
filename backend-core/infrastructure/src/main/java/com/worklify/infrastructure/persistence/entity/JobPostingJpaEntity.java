package com.worklify.infrastructure.persistence.entity;

import com.worklify.domain.job.model.JobStatus;
import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

/**
 * Bổ sung field workType bị thiếu, khớp với cột work_type trong bảng job_postings (init.sql)
 * và field workType trong domain model JobPosting.
 */
@Entity
@Table(name = "job_postings", indexes = {
        // Tin của một công ty (trang quản lý tin, đếm tin đang mở theo gói)
        @Index(name = "idx_job_company_status", columnList = "company_id, status"),
        // Tìm kiếm công khai: ACTIVE và chưa hết hạn, mới nhất trước
        @Index(name = "idx_job_status_expires", columnList = "status, expires_at")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class JobPostingJpaEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "company_id", nullable = false)
    private Long companyId;

    @Column(nullable = false, length = 255)
    private String title;

    @Column(columnDefinition = "TEXT", nullable = false)
    private String description;

    @Column(columnDefinition = "TEXT")
    private String requirements;

    @Column(name = "salary_range", length = 100)
    private String salaryRange;

    // Khoảng lương (triệu VNĐ/tháng) dùng để lọc; null = thoả thuận / không rõ
    @Column(name = "salary_min")
    private Integer salaryMin;

    @Column(name = "salary_max")
    private Integer salaryMax;

    @Column(nullable = false, length = 255)
    private String location;

    @Column(name = "work_type", length = 50)
    private String workType;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 50)
    private JobStatus status;

    @Column(name = "rejection_reason", length = 1000)
    private String rejectionReason;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "expires_at")
    private LocalDateTime expiresAt;

    /** Lĩnh vực (JobIndustry.VALUES); tin cũ được điền theo lĩnh vực công ty bởi JobIndustryBackfillRunner. */
    @Column(name = "industry", length = 100)
    private String industry;

    /** Lần admin duyệt gần nhất; có thì đóng rồi mở lại không phải duyệt lại. */
    @Column(name = "approved_at")
    private LocalDateTime approvedAt;
}