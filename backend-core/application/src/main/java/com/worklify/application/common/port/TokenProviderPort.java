package com.worklify.application.common.port;

public interface TokenProviderPort {
    /** Tạo chuỗi token mã hóa chứa thông tin định danh */
    String generateToken(String email, String role, Long userId);

    /** Thời hạn của token vừa tạo (mili giây), trả cho client ở AuthResponse.expiresIn. */
    long getExpirationTimeMs();
}