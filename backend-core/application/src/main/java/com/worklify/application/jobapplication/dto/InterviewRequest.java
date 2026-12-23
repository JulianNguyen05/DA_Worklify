package com.worklify.application.jobapplication.dto;

import com.worklify.domain.interview.model.InterviewMode;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.time.LocalDateTime;

@Data
public class InterviewRequest {
    /** Giờ Việt Nam, không kèm múi giờ (ví dụ 2026-12-25T09:00). */
    @NotNull(message = "Vui lòng chọn ngày giờ phỏng vấn.")
    private LocalDateTime scheduledAt;

    @NotNull(message = "Vui lòng nhập thời lượng phỏng vấn.")
    private Integer durationMinutes;

    @NotNull(message = "Vui lòng chọn hình thức phỏng vấn.")
    private InterviewMode mode;

    @Size(max = 500, message = "Địa điểm tối đa 500 ký tự.")
    private String location;

    @Size(max = 1000, message = "Lời nhắn tối đa 1000 ký tự.")
    private String note;
}
