package com.worklify.application.auth.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

/** Bật / tắt xác thực 2 lớp phải nhập lại mật khẩu. */
@Data
public class ConfirmPasswordRequest {
    @NotBlank(message = "Vui lòng nhập mật khẩu hiện tại.")
    private String password;
}
