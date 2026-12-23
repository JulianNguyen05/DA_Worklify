package com.worklify.domain.interview.model;

public enum InterviewStatus {
    /** Đã gửi lịch, chờ ứng viên trả lời. */
    PROPOSED,
    CONFIRMED,
    /** Ứng viên xin đổi lịch, chờ nhà tuyển dụng gửi lịch mới. */
    CHANGE_REQUESTED
}
