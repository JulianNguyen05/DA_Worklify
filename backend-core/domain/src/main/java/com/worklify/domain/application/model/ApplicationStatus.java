package com.worklify.domain.application.model;

import java.util.EnumSet;
import java.util.Set;

public enum ApplicationStatus {
    PENDING,
    REVIEWED,
    INTERVIEW_SCHEDULED,
    ACCEPTED,
    REJECTED,
    /** Ứng viên tự rút khi đơn còn PENDING; NTD không thấy đơn này, ứng viên vẫn thấy trong lịch sử. */
    WITHDRAWN;

    /** Các trạng thái kế tiếp hợp lệ trong quy trình tuyển dụng (NTD đổi); WITHDRAWN chỉ do ứng viên rút. */
    public Set<ApplicationStatus> nextStatuses() {
        return switch (this) {
            case PENDING -> EnumSet.of(REVIEWED, REJECTED);
            case REVIEWED -> EnumSet.of(INTERVIEW_SCHEDULED, ACCEPTED, REJECTED);
            case INTERVIEW_SCHEDULED -> EnumSet.of(ACCEPTED, REJECTED);
            case ACCEPTED, REJECTED, WITHDRAWN -> EnumSet.noneOf(ApplicationStatus.class);
        };
    }

    /** Đơn gần nhất ở trạng thái này thì ứng viên được nộp lại vào cùng tin (nếu chưa hết số lần). */
    public boolean allowsReapply() {
        return this == WITHDRAWN || this == REJECTED;
    }

    public boolean canMoveTo(ApplicationStatus next) {
        return nextStatuses().contains(next);
    }
}
