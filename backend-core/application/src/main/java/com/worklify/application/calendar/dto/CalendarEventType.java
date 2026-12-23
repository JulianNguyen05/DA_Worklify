package com.worklify.application.calendar.dto;

public enum CalendarEventType {
    /** Hẹn phỏng vấn (cả hai vai trò). */
    INTERVIEW,
    /** Hạn nộp của tin ứng viên đã lưu và chưa ứng tuyển. */
    SAVED_JOB_DEADLINE,
    /** Hạn nộp của tin công ty mình đang mở. */
    JOB_DEADLINE
}
