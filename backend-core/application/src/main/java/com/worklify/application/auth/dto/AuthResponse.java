package com.worklify.application.auth.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.worklify.domain.auth.model.Role;
import lombok.Builder;
import lombok.Data;

/**
 * Kết quả đăng nhập. Hai trường hợp:
 * - Đăng nhập xong: có accessToken, userId, role...
 * - Tài khoản bật MFA: mfaRequired = true, chỉ có mfaToken + email đã che; client gọi tiếp
 *   POST /auth/login/mfa với mfaToken và mã 6 số nhận qua email để lấy accessToken.
 */
@Data
@Builder
@JsonInclude(JsonInclude.Include.NON_NULL)
public class AuthResponse {
    private String accessToken;
    private String refreshToken;
    private Long expiresIn;
    private Long userId;
    private Role role;
    private String email;
    private String fullName;
    private Boolean mfaEnabled;

    private Boolean mfaRequired;
    private String mfaToken;
    private String mfaEmailHint;
}
