package com.worklify.application.common.exception;

/**
 * Đăng nhập thất bại (sai email hoặc mật khẩu) → HTTP 401.
 * Chỉ dùng cho bước đăng nhập; nhập sai mật khẩu hiện tại khi đổi mật khẩu vẫn là 400,
 * vì frontend coi 401 trên request có token là hết phiên và đăng xuất người dùng.
 */
public class AuthenticationFailedException extends RuntimeException {
    public AuthenticationFailedException(String message) {
        super(message);
    }
}
