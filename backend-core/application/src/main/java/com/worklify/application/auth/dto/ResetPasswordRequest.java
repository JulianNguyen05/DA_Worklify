package com.worklify.application.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class ResetPasswordRequest {
    @NotBlank(message = "Thiếu mã đặt lại mật khẩu.")
    private String token;

    @NotBlank(message = "Mật khẩu mới không được để trống.")
    @Size(min = 6, max = 100, message = "Mật khẩu mới phải có từ 6 đến 100 ký tự.")
    private String newPassword;
}
