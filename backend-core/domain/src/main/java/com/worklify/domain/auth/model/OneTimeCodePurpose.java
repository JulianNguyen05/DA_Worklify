package com.worklify.domain.auth.model;

public enum OneTimeCodePurpose {
    /** Link đặt lại mật khẩu gửi qua email. */
    PASSWORD_RESET,
    /** Mã 6 số gửi qua email ở bước 2 khi đăng nhập (tài khoản bật MFA). */
    LOGIN_MFA
}
