package com.worklify.infrastructure.persistence.repository;

import com.worklify.infrastructure.persistence.entity.JobAlertQueueJpaEntity;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface JobAlertQueueJpaRepository extends JpaRepository<JobAlertQueueJpaEntity, Long> {

    @Modifying
    @Query(value = "INSERT INTO job_alert_queue (job_id, version, attempts, requested_at, next_attempt_at) "
            + "VALUES (:jobId, 1, 0, :now, :now) "
            + "ON DUPLICATE KEY UPDATE version = version + 1, attempts = 0, requested_at = :now, next_attempt_at = :now",
            nativeQuery = true)
    void enqueue(@Param("jobId") Long jobId, @Param("now") LocalDateTime now);

    @Query("SELECT q.jobId FROM JobAlertQueueJpaEntity q WHERE q.nextAttemptAt <= :now ORDER BY q.nextAttemptAt, q.jobId")
    List<Long> findDueJobIds(@Param("now") LocalDateTime now, Pageable pageable);

    @Modifying(clearAutomatically = true)
    @Query("UPDATE JobAlertQueueJpaEntity q SET q.attempts = q.attempts + 1, q.nextAttemptAt = :leaseUntil "
            + "WHERE q.jobId = :jobId AND q.nextAttemptAt <= :now")
    int claim(@Param("jobId") Long jobId, @Param("now") LocalDateTime now, @Param("leaseUntil") LocalDateTime leaseUntil);

    @Modifying(clearAutomatically = true)
    @Query("UPDATE JobAlertQueueJpaEntity q SET q.nextAttemptAt = :at WHERE q.jobId = :jobId AND q.version = :version")
    int retryAt(@Param("jobId") Long jobId, @Param("version") int version, @Param("at") LocalDateTime at);

    @Modifying(clearAutomatically = true)
    @Query("DELETE FROM JobAlertQueueJpaEntity q WHERE q.jobId = :jobId AND q.version = :version")
    int finish(@Param("jobId") Long jobId, @Param("version") int version);
}
