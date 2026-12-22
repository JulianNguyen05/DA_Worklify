package com.worklify.application.matching.dto;

import com.worklify.domain.application.model.ApplicationStatus;
import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * Một hồ sơ ứng tuyển kèm điểm phù hợp AI, dùng cho màn hình xếp hạng ứng viên của nhà tuyển dụng.
 */
@Data
@Builder
public class ApplicationMatchResponse {
    private Long applicationId;
    private Long candidateId;
    private String candidateName;
    private ApplicationStatus status;
    private LocalDateTime appliedAt;

    /** null khi không chấm được (vd ứng viên chưa có hồ sơ online) — lý do nằm ở {@link #note}. */
    private CvJdScoreResponse match;
    private String note;
    /** Nguồn dữ liệu đã chấm: CV đã nộp kèm đơn (CV tạo trên Worklify) hoặc hồ sơ online (CV tải lên dạng file). */
    private String source;

    public static final String SOURCE_SUBMITTED_CV = "SUBMITTED_CV";
    public static final String SOURCE_ONLINE_PROFILE = "ONLINE_PROFILE";
}
