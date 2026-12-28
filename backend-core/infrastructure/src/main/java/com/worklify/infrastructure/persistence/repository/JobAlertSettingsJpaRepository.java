package com.worklify.infrastructure.persistence.repository;

import com.worklify.infrastructure.persistence.entity.JobAlertSettingsJpaEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;

public interface JobAlertSettingsJpaRepository extends JpaRepository<JobAlertSettingsJpaEntity, Long> {

    /** Một câu lệnh, nên hai lần lưu đầu tiên cùng lúc không thành lỗi trùng khoá. */
    @Modifying(clearAutomatically = true)
    @Query(value = "INSERT INTO job_alert_settings (user_id, enabled, email_enabled, min_score, updated_at) "
            + "VALUES (:userId, :enabled, :emailEnabled, :minScore, :now) "
            + "ON DUPLICATE KEY UPDATE enabled = :enabled, email_enabled = :emailEnabled, min_score = :minScore, updated_at = :now",
            nativeQuery = true)
    void upsert(@Param("userId") Long userId, @Param("enabled") boolean enabled, @Param("emailEnabled") boolean emailEnabled,
                @Param("minScore") int minScore, @Param("now") LocalDateTime now);
}
