package com.worklify.application.calendar.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.worklify.domain.interview.model.InterviewMode;
import com.worklify.domain.interview.model.InterviewStatus;

import java.time.LocalDateTime;

/**
 * Một mục trên trang Lịch. {@code withName}: tên công ty (ứng viên xem) hoặc tên ứng viên (nhà tuyển dụng xem),
 * null với hạn nộp tin của chính công ty mình. Các trường từ applicationId trở đi chỉ có ở lịch phỏng vấn.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record CalendarEventDto(CalendarEventType type, LocalDateTime at, Long jobId, String jobTitle, String withName,
                               Long applicationId, Integer durationMinutes, InterviewMode interviewMode,
                               InterviewStatus interviewStatus) {

    /** Lịch phỏng vấn. */
    public CalendarEventDto(LocalDateTime at, Long jobId, String jobTitle, String withName, Long applicationId,
                            Integer durationMinutes, InterviewMode interviewMode, InterviewStatus interviewStatus) {
        this(CalendarEventType.INTERVIEW, at, jobId, jobTitle, withName, applicationId, durationMinutes,
                interviewMode, interviewStatus);
    }

    /** Hạn nộp của tin đã lưu. */
    public CalendarEventDto(LocalDateTime at, Long jobId, String jobTitle, String companyName) {
        this(CalendarEventType.SAVED_JOB_DEADLINE, at, jobId, jobTitle, companyName, null, null, null, null);
    }

    /** Hạn nộp của tin công ty mình. */
    public CalendarEventDto(LocalDateTime at, Long jobId, String jobTitle) {
        this(CalendarEventType.JOB_DEADLINE, at, jobId, jobTitle, null, null, null, null, null);
    }
}
