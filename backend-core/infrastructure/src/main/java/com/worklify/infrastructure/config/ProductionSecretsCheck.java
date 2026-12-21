package com.worklify.infrastructure.config;

import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import java.util.Base64;

/**
 * Profile prod: không cho khởi động khi các bí mật vẫn là giá trị mặc định ghi trong repo (ai đọc mã nguồn
 * cũng biết) hoặc quá yếu:
 * - INTERNAL_API_KEY (khoá nội bộ backend-core ↔ backend-ml, đặt cùng giá trị cho cả hai dịch vụ);
 * - JWT_SECRET (khoá ký JWT; ai biết khoá này tự ký được token ADMIN).
 */
@Component
@Profile("prod")
public class ProductionSecretsCheck {

    static final String DEV_DEFAULT_KEY = "local-dev-only-change-me";
    static final String DEV_DEFAULT_JWT_SECRET =
            "c21hcnRtYXRjaC1zdXBlci1zZWNyZXQta2V5LTIwMjYtbWluaW11bS0yNTYtYml0cyE=";

    @Value("${worklify.internal.api-key:}")
    private String internalApiKey;

    @Value("${spring.security.jwt.secret:}")
    private String jwtSecret;

    @PostConstruct
    void verify() {
        check(internalApiKey);
        checkJwtSecret(jwtSecret);
    }

    static void check(String key) {
        if (key == null || key.isBlank() || DEV_DEFAULT_KEY.equals(key) || key.length() < 24) {
            throw new IllegalStateException("Profile prod cần INTERNAL_API_KEY riêng (ít nhất 24 ký tự, khác giá trị mặc định "
                    + "trong repo), đặt cùng giá trị cho backend-core và backend-ml.");
        }
    }

    /** Khoá JWT là chuỗi Base64 (JwtService giải mã bằng Base64), HS256 cần ít nhất 256 bit = 32 byte. */
    static void checkJwtSecret(String secret) {
        String hint = "Profile prod cần JWT_SECRET riêng: chuỗi Base64 của ít nhất 32 byte ngẫu nhiên, khác giá trị mặc định "
                + "trong repo (tạo bằng: openssl rand -base64 48).";
        if (secret == null || secret.isBlank() || DEV_DEFAULT_JWT_SECRET.equals(secret.trim())) {
            throw new IllegalStateException(hint);
        }
        byte[] bytes;
        try {
            bytes = Base64.getDecoder().decode(secret.trim());
        } catch (IllegalArgumentException e) {
            throw new IllegalStateException(hint);
        }
        if (bytes.length < 32) {
            throw new IllegalStateException(hint);
        }
    }
}
