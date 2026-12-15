package com.worklify.infrastructure.config;

import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/**
 * Profile prod: không cho khởi động khi khoá nội bộ backend-core ↔ backend-ml vẫn là giá trị mặc định
 * trong repo (ai đọc mã nguồn cũng biết) hoặc quá ngắn. Đặt bằng biến môi trường INTERNAL_API_KEY,
 * cùng giá trị cho cả hai dịch vụ.
 */
@Component
@Profile("prod")
public class ProductionSecretsCheck {

    static final String DEV_DEFAULT_KEY = "local-dev-only-change-me";

    @Value("${worklify.internal.api-key:}")
    private String internalApiKey;

    @PostConstruct
    void verify() {
        check(internalApiKey);
    }

    static void check(String key) {
        if (key == null || key.isBlank() || DEV_DEFAULT_KEY.equals(key) || key.length() < 24) {
            throw new IllegalStateException("Profile prod cần INTERNAL_API_KEY riêng (ít nhất 24 ký tự, khác giá trị mặc định "
                    + "trong repo), đặt cùng giá trị cho backend-core và backend-ml.");
        }
    }
}
