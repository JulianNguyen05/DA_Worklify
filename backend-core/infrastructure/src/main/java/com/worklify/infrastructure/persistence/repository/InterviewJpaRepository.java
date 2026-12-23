package com.worklify.infrastructure.persistence.repository;

import com.worklify.domain.application.model.ApplicationStatus;
import com.worklify.domain.interview.model.InterviewStatus;
import com.worklify.infrastructure.persistence.entity.InterviewJpaEntity;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface InterviewJpaRepository extends JpaRepository<InterviewJpaEntity, Long> {
    Optional<InterviewJpaEntity> findByApplicationId(Long applicationId);

    List<InterviewJpaEntity> findByApplicationIdIn(Collection<Long> applicationIds);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE InterviewJpaEntity i SET i.scheduledAt = :#{#v.scheduledAt}, i.durationMinutes = :#{#v.durationMinutes}, "
            + "i.mode = :#{#v.mode}, i.location = :#{#v.location}, i.note = :#{#v.note}, i.status = :#{#v.status}, "
            + "i.candidateMessage = :#{#v.candidateMessage}, i.respondedAt = :#{#v.respondedAt}, "
            + "i.remindAt = :#{#v.remindAt}, i.revision = :#{#v.revision} "
            + "WHERE i.id = :#{#v.id} AND i.revision = :expected")
    int updateSchedule(@Param("v") InterviewJpaEntity v, @Param("expected") int expected);

    /** Không ghi remind_at để không bật lại lời nhắc vừa được gửi cùng lúc; xin đổi lịch thì xoá bằng clearReminder. */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE InterviewJpaEntity i SET i.status = :status, i.candidateMessage = :message, "
            + "i.respondedAt = :respondedAt, i.revision = :revision WHERE i.id = :id AND i.revision = :expected")
    int updateResponse(@Param("id") Long id, @Param("expected") int expected, @Param("revision") int revision,
                       @Param("status") InterviewStatus status, @Param("message") String message,
                       @Param("respondedAt") LocalDateTime respondedAt);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE InterviewJpaEntity i SET i.remindAt = NULL WHERE i.id = :id")
    void clearReminder(@Param("id") Long id);

    @Query("SELECT i.applicationId FROM InterviewJpaEntity i JOIN ApplicationJpaEntity a ON a.id = i.applicationId "
            + "WHERE i.remindAt <= :now AND i.scheduledAt > :now AND a.status = :status ORDER BY i.scheduledAt")
    List<Long> findDueForReminder(@Param("now") LocalDateTime now, @Param("status") ApplicationStatus status, Pageable limit);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE InterviewJpaEntity i SET i.remindAt = NULL WHERE i.id = :id AND i.remindAt = :remindAt")
    int claimReminder(@Param("id") Long id, @Param("remindAt") LocalDateTime remindAt);
}
