package com.worklify.infrastructure.persistence.entity;

import com.worklify.domain.application.model.ApplicationStatus;
import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

/**
 * Một ứng viên nộp lại được vào cùng tin sau khi rút / bị từ chối, mỗi lần là một dòng mới.
 * Khoá unique (job, ứng viên, lần nộp) chống hai request nộp cùng lúc và giữ tối đa
 * {@code Application.MAX_ATTEMPTS_PER_JOB} lần. DB cũ có khoá (job_id, candidate_id) được
 * {@code ApplicationSchemaUpgradeRunner} gỡ lúc khởi động.
 */
@Entity
@Table(name = "applications",
        uniqueConstraints = @UniqueConstraint(name = "uk_app_job_candidate_attempt",
                columnNames = {"job_id", "candidate_id", "attempt_no"}),
        // Lọc theo job_id dùng được khoá unique ở trên; thêm index cho trang "Việc đã ứng tuyển" của ứng viên
        indexes = @Index(name = "idx_app_candidate", columnList = "candidate_id, applied_at"))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ApplicationJpaEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "job_id", nullable = false)
    private Long jobId;

    @Column(name = "candidate_id", nullable = false)
    private Long candidateId;

    @Column(name = "cv_id")
    private Long cvId;

    @Column(name = "cover_letter", columnDefinition = "TEXT")
    private String coverLetter;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 50)
    private ApplicationStatus status;

    @Column(name = "applied_at", nullable = false, updatable = false)
    private LocalDateTime appliedAt;

    @Column(name = "status_note", columnDefinition = "TEXT")
    private String statusNote;

    @Column(name = "status_updated_at")
    private LocalDateTime statusUpdatedAt;

    @Column(name = "attempt_no", nullable = false)
    private int attemptNo;

    @Column(name = "withdrawn_at")
    private LocalDateTime withdrawnAt;
}