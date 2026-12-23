package com.worklify.application.jobapplication.dto;

import com.worklify.domain.application.model.ApplicationStatus;
import lombok.Builder;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Builder
public class ApplicationResponse {
    private Long id;
    private Long jobId;
    private Long cvId;
    private Long candidateId;
    private String coverLetter;
    private ApplicationStatus status;
    private LocalDateTime appliedAt;
    // Lời nhắn của nhà tuyển dụng kèm lần đổi trạng thái gần nhất
    private String statusNote;
    private LocalDateTime statusUpdatedAt;
    /** Lần nộp thứ mấy vào tin này (nộp lại sau khi rút / bị từ chối thì tăng dần). */
    private int attemptNo;
    private LocalDateTime withdrawnAt;

    /** Lịch phỏng vấn, null khi đơn chưa có lịch. */
    private InterviewDto interview;

    private String jobTitle;
    private String companyName;
    private String companyLogo;
    private String cvFileName;
    private String candidateName;
    private String candidateEmail;
    private String candidatePhone;

    // Các trạng thái nhà tuyển dụng được chuyển tới tiếp theo (để giao diện chỉ hiện nút hợp lệ)
    private java.util.Set<ApplicationStatus> nextStatuses;
}