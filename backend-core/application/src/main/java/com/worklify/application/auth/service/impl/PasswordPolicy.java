package com.worklify.application.auth.service.impl;

import java.util.Locale;

/**
 * Quy tắc mật khẩu khi đặt mới (đăng ký, đặt lại, đổi mật khẩu). Không áp dụng lúc đăng nhập nên tài khoản
 * tạo theo quy tắc cũ (tối thiểu 6 ký tự) vẫn đăng nhập được.
 */
public final class PasswordPolicy {

    public static final int MIN_LENGTH = 8;
    public static final int MAX_LENGTH = 72;
    /** BCrypt chỉ dùng 72 byte đầu: phần sau bị bỏ qua nên gõ sai đuôi vẫn đăng nhập được. */
    private static final int MAX_BYTES = 72;

    private PasswordPolicy() {
    }

    /** Ném IllegalArgumentException (→ 400) kèm lý do đầu tiên không đạt. */
    public static void check(String password, String email) {
        if (password == null || password.length() < MIN_LENGTH) {
            throw new IllegalArgumentException("Mật khẩu phải có ít nhất " + MIN_LENGTH + " ký tự.");
        }
        if (password.length() > MAX_LENGTH) {
            throw new IllegalArgumentException("Mật khẩu không được dài quá " + MAX_LENGTH + " ký tự.");
        }
        if (password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > MAX_BYTES) {
            throw new IllegalArgumentException("Mật khẩu quá dài: chữ có dấu tính bằng 2-3 ký tự, tổng cộng tối đa " + MAX_BYTES + ".");
        }
        if (password.chars().noneMatch(Character::isLetter) || password.chars().noneMatch(Character::isDigit)) {
            throw new IllegalArgumentException("Mật khẩu phải có cả chữ và số.");
        }
        if (email != null) {
            String lower = password.toLowerCase(Locale.ROOT);
            String localPart = email.toLowerCase(Locale.ROOT).split("@")[0];
            if (lower.equals(email.toLowerCase(Locale.ROOT)) || (localPart.length() >= 4 && lower.contains(localPart))) {
                throw new IllegalArgumentException("Mật khẩu không được chứa địa chỉ email của bạn.");
            }
        }
    }
}
