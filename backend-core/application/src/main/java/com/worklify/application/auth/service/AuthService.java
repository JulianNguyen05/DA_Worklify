package com.worklify.application.auth.service;
import com.worklify.application.auth.dto.*;

public interface AuthService {
    UserResponse register(RegisterRequest request);

    /** Đăng nhập; tài khoản bật MFA thì gửi mã qua email và trả về mfaRequired + mfaToken thay cho accessToken. */
    AuthResponse login(LoginRequest request);

    /** Bước 2 của đăng nhập có MFA: đổi mfaToken + mã 6 số lấy accessToken. */
    AuthResponse verifyMfa(MfaVerifyRequest request);

    void enableMfa(Long userId);

    void disableMfa(Long userId, DisableMfaRequest request);

    /** Gửi link đặt lại mật khẩu qua email (luôn "thành công" để không lộ email nào có tài khoản). */
    void forgotPassword(String email);

    void resetPassword(ResetPasswordRequest request);

    void changePassword(Long userId, ChangePasswordRequest request);
}
