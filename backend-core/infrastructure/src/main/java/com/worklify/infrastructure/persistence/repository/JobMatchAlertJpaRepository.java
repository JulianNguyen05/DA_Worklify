package com.worklify.infrastructure.persistence.repository;

import com.worklify.infrastructure.persistence.entity.JobMatchAlertJpaEntity;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

public interface JobMatchAlertJpaRepository extends JpaRepository<JobMatchAlertJpaEntity, Long> {

    String NOT_WITHDRAWN = "ap.status <> com.worklify.domain.application.model.ApplicationStatus.WITHDRAWN";

    /** Tin của a còn nhận hồ sơ, công ty không bị ẩn, và ứng viên chưa có đơn nào còn hiệu lực. */
    String STILL_OPEN = "EXISTS (SELECT 1 FROM JobPostingJpaEntity j WHERE j.id = a.jobId "
            + "AND j.status = com.worklify.domain.job.model.JobStatus.ACTIVE AND (j.expiresAt IS NULL OR j.expiresAt > :now) "
            + "AND NOT EXISTS (" + JobPostingJpaRepository.HIDDEN_COMPANY + ")) "
            + "AND NOT EXISTS (SELECT 1 FROM ApplicationJpaEntity ap WHERE ap.jobId = a.jobId "
            + "AND ap.candidateId = a.userId AND " + NOT_WITHDRAWN + ")";

    @Query("SELECT u.id FROM UserJpaEntity u WHERE u.id > :afterUserId "
            + "AND u.role = com.worklify.domain.auth.model.Role.CANDIDATE "
            + "AND u.status = com.worklify.domain.auth.model.UserStatus.ACTIVE "
            + "AND EXISTS (SELECT 1 FROM CandidateProfileJpaEntity p WHERE p.userId = u.id) "
            + "AND NOT EXISTS (SELECT 1 FROM JobAlertSettingsJpaEntity s WHERE s.userId = u.id AND s.enabled = false) "
            + "AND NOT EXISTS (SELECT 1 FROM JobMatchAlertJpaEntity a WHERE a.userId = u.id AND a.jobId = :jobId) "
            + "AND NOT EXISTS (SELECT 1 FROM ApplicationJpaEntity ap WHERE ap.jobId = :jobId AND ap.candidateId = u.id AND "
            + NOT_WITHDRAWN + ") ORDER BY u.id")
    List<Long> findCandidateIdsToScore(@Param("jobId") Long jobId, @Param("afterUserId") Long afterUserId, Pageable pageable);

    @Modifying
    @Query(value = "INSERT IGNORE INTO job_match_alerts (user_id, job_id, score, missing_skills, created_at) "
            + "VALUES (:userId, :jobId, :score, :missingSkills, :now)", nativeQuery = true)
    int insertIgnore(@Param("userId") Long userId, @Param("jobId") Long jobId, @Param("score") int score,
                     @Param("missingSkills") String missingSkills, @Param("now") LocalDateTime now);

    @Query("SELECT a.userId, COUNT(a) FROM JobMatchAlertJpaEntity a "
            + "WHERE a.userId IN :userIds AND a.createdAt >= :since GROUP BY a.userId")
    List<Object[]> countSince(@Param("userIds") Collection<Long> userIds, @Param("since") LocalDateTime since);

    @Query("SELECT a FROM JobMatchAlertJpaEntity a WHERE a.userId = :userId AND " + STILL_OPEN + " ORDER BY a.id DESC")
    List<JobMatchAlertJpaEntity> findOpenAlerts(@Param("userId") Long userId, @Param("now") LocalDateTime now, Pageable pageable);

    @Query("SELECT a.userId FROM JobMatchAlertJpaEntity a JOIN UserJpaEntity u ON u.id = a.userId "
            + "WHERE a.emailedAt IS NULL AND a.createdAt >= :createdSince "
            + "AND u.status = com.worklify.domain.auth.model.UserStatus.ACTIVE "
            + "AND NOT EXISTS (SELECT 1 FROM JobAlertSettingsJpaEntity s WHERE s.userId = a.userId "
            + "AND (s.enabled = false OR s.emailEnabled = false)) "
            + "AND NOT EXISTS (SELECT 1 FROM JobMatchAlertJpaEntity e WHERE e.userId = a.userId AND e.emailedAt >= :startOfDay) "
            + "GROUP BY a.userId HAVING MIN(a.createdAt) <= :settledBefore ORDER BY a.userId")
    List<Long> findUserIdsToEmail(@Param("createdSince") LocalDateTime createdSince,
                                  @Param("settledBefore") LocalDateTime settledBefore,
                                  @Param("startOfDay") LocalDateTime startOfDay, Pageable pageable);

    @Modifying(clearAutomatically = true)
    @Query("UPDATE JobMatchAlertJpaEntity a SET a.emailedAt = :now "
            + "WHERE a.userId = :userId AND a.emailedAt IS NULL AND a.createdAt >= :createdSince")
    int markEmailed(@Param("userId") Long userId, @Param("createdSince") LocalDateTime createdSince, @Param("now") LocalDateTime now);

    @Query("SELECT a FROM JobMatchAlertJpaEntity a WHERE a.userId = :userId AND a.emailedAt = :emailedAt AND " + STILL_OPEN
            + " ORDER BY a.score DESC, a.id DESC")
    List<JobMatchAlertJpaEntity> findOpenAlertsEmailedAt(@Param("userId") Long userId, @Param("emailedAt") LocalDateTime emailedAt,
                                                         @Param("now") LocalDateTime now);
}
