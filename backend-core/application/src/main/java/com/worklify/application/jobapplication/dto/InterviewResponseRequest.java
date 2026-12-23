package com.worklify.application.jobapplication.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

/** Ứng viên trả lời lịch phỏng vấn. */
@Data
public class InterviewResponseRequest {
    public enum Action { CONFIRM, REQUEST_CHANGE }

    @NotNull(message = "Vui lòng chọn xác nhận hoặc xin đổi lịch.")
    private Action action;

    /** Bản lịch ứng viên đang nhìn thấy; lịch vừa bị đổi thì từ chối (409) thay vì xác nhận nhầm giờ mới. */
    @NotNull(message = "Thiếu thông tin lịch phỏng vấn, vui lòng tải lại trang.")
    private Integer revision;

    @Size(max = 1000, message = "Lời nhắn tối đa 1000 ký tự.")
    private String message;
}
