package com.worklify.infrastructure.persistence.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/** Không có dòng = dùng cài đặt mặc định (JobAlertSettings.defaults). */
@Entity
@Table(name = "job_alert_settings")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class JobAlertSettingsJpaEntity {

    @Id
    @Column(name = "user_id")
    private Long userId;

    @Column(nullable = false)
    private boolean enabled;

    @Column(name = "email_enabled", nullable = false)
    private boolean emailEnabled;

    @Column(name = "min_score", nullable = false)
    private int minScore;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}
