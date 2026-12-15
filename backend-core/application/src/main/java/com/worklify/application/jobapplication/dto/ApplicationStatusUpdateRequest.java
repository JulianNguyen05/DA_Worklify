package com.worklify.application.jobapplication.dto;

import com.worklify.domain.application.model.ApplicationStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class ApplicationStatusUpdateRequest {

    @NotNull(message = "Vui lòng chọn trạng thái mới.")
    private ApplicationStatus status;

    /** Lời nhắn gửi ứng viên (lịch phỏng vấn, lý do từ chối...), không bắt buộc. */
    @Size(max = 1000, message = "Lời nhắn tối đa 1000 ký tự.")
    private String note;
}
