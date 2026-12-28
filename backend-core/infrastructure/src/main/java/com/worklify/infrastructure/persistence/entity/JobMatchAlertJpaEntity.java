package com.worklify.infrastructure.persistence.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "job_match_alerts",
        uniqueConstraints = @UniqueConstraint(name = "uk_job_match_alert", columnNames = {"user_id", "job_id"}),
        indexes = @Index(name = "idx_job_match_alert_email", columnList = "emailed_at, created_at"))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class JobMatchAlertJpaEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "job_id", nullable = false)
    private Long jobId;

    @Column(nullable = false)
    private int score;

    /** Vài kỹ năng còn thiếu, cách nhau bằng ", ". */
    @Column(name = "missing_skills", length = 500)
    private String missingSkills;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    /** null = chưa đưa vào email gộp. */
    @Column(name = "emailed_at")
    private LocalDateTime emailedAt;
}
