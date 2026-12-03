package com.worklify.application.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.Data;

@Data
public class MfaVerifyRequest {
    @NotBlank(message = "Phiên đăng nhập không hợp lệ, vui lòng đăng nhập lại.")
    private String mfaToken;

    @NotBlank(message = "Vui lòng nhập mã xác thực.")
    @Pattern(regexp = "[0-9]{6}", message = "Mã xác thực gồm 6 chữ số.")
    private String code;
}
