package com.worklify.application.auth.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class DisableMfaRequest {
    @NotBlank(message = "Vui lòng nhập mật khẩu hiện tại để tắt xác thực 2 lớp.")
    private String password;
}
