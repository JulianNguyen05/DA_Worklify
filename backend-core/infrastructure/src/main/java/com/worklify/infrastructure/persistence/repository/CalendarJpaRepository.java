package com.worklify.infrastructure.persistence.repository;

import com.worklify.application.calendar.dto.CalendarEventDto;
import com.worklify.infrastructure.persistence.entity.InterviewJpaEntity;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

/** Truy vấn chỉ đọc cho trang Lịch: lấy sẵn tên công ty / ứng viên bằng JOIN, không truy vấn theo từng mục. */
public interface CalendarJpaRepository extends Repository<InterviewJpaEntity, Long> {

    String INTERVIEW = "SELECT new com.worklify.application.calendar.dto.CalendarEventDto(i.scheduledAt, j.id, j.title, ";
    /** Đơn còn ở bước phỏng vấn, hoặc có kết quả sau khi đã phỏng vấn (kết quả có trước giờ hẹn = buổi hẹn bị huỷ). */
    String INTERVIEW_IN_RANGE = "i.scheduledAt >= :from AND i.scheduledAt < :to "
            + "AND (a.status = com.worklify.domain.application.model.ApplicationStatus.INTERVIEW_SCHEDULED "
            + "OR (a.status IN (com.worklify.domain.application.model.ApplicationStatus.ACCEPTED, "
            + "com.worklify.domain.application.model.ApplicationStatus.REJECTED) AND a.statusUpdatedAt >= i.scheduledAt))";
    String OPEN_JOB_DEADLINE_IN_RANGE = "j.status = com.worklify.domain.job.model.JobStatus.ACTIVE "
            + "AND j.expiresAt >= :from AND j.expiresAt < :to "
            + "AND NOT EXISTS (" + JobPostingJpaRepository.HIDDEN_COMPANY + ")";

    @Query(INTERVIEW + "c.companyName, a.id, i.durationMinutes, i.mode, i.status) "
            + "FROM InterviewJpaEntity i JOIN ApplicationJpaEntity a ON a.id = i.applicationId "
            + "JOIN JobPostingJpaEntity j ON j.id = a.jobId LEFT JOIN CompanyProfileJpaEntity c ON c.id = j.companyId "
            + "WHERE a.candidateId = :userId AND " + INTERVIEW_IN_RANGE)
    List<CalendarEventDto> findCandidateInterviews(@Param("userId") Long userId, @Param("from") LocalDateTime from,
                                                   @Param("to") LocalDateTime to);

    @Query(INTERVIEW + "p.fullName, a.id, i.durationMinutes, i.mode, i.status) "
            + "FROM InterviewJpaEntity i JOIN ApplicationJpaEntity a ON a.id = i.applicationId "
            + "JOIN JobPostingJpaEntity j ON j.id = a.jobId JOIN CompanyProfileJpaEntity c ON c.id = j.companyId "
            + "LEFT JOIN CandidateProfileJpaEntity p ON p.userId = a.candidateId "
            + "WHERE c.userId = :userId AND " + INTERVIEW_IN_RANGE)
    List<CalendarEventDto> findEmployerInterviews(@Param("userId") Long userId, @Param("from") LocalDateTime from,
                                                  @Param("to") LocalDateTime to);

    @Query("SELECT new com.worklify.application.calendar.dto.CalendarEventDto(j.expiresAt, j.id, j.title, c.companyName) "
            + "FROM SavedJobJpaEntity s JOIN JobPostingJpaEntity j ON j.id = s.jobId "
            + "LEFT JOIN CompanyProfileJpaEntity c ON c.id = j.companyId "
            + "WHERE s.candidateId = :userId AND " + OPEN_JOB_DEADLINE_IN_RANGE
            // Cùng luật ApplicationStatus.allowsReapply: chỉ đơn đã rút / bị từ chối mới nộp lại được
            + " AND NOT EXISTS (SELECT 1 FROM ApplicationJpaEntity a WHERE a.jobId = j.id AND a.candidateId = :userId "
            + "AND a.status NOT IN (com.worklify.domain.application.model.ApplicationStatus.WITHDRAWN, "
            + "com.worklify.domain.application.model.ApplicationStatus.REJECTED))")
    List<CalendarEventDto> findSavedJobDeadlines(@Param("userId") Long userId, @Param("from") LocalDateTime from,
                                                 @Param("to") LocalDateTime to);

    @Query("SELECT new com.worklify.application.calendar.dto.CalendarEventDto(j.expiresAt, j.id, j.title) "
            + "FROM JobPostingJpaEntity j JOIN CompanyProfileJpaEntity c ON c.id = j.companyId "
            + "WHERE c.userId = :userId AND " + OPEN_JOB_DEADLINE_IN_RANGE)
    List<CalendarEventDto> findEmployerJobDeadlines(@Param("userId") Long userId, @Param("from") LocalDateTime from,
                                                    @Param("to") LocalDateTime to);
}
