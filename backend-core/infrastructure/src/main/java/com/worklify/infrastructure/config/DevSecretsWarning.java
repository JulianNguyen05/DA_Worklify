package com.worklify.infrastructure.config;

import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

/**
 * Ngoài profile prod (dev, Docker compose ở gốc repo): vẫn cho chạy với bí mật mặc định trong repo để dễ thử,
 * nhưng ghi cảnh báo rõ ràng lúc khởi động. Với JWT_SECRET mặc định, ai đọc repo cũng tự ký được token cho bất kỳ
 * email nào (kể cả admin), nên không được mở cổng ra ngoài máy khi còn cảnh báo này.
 */
@Slf4j
@Component
@Profile("!prod")
public class DevSecretsWarning {

    @Value("${worklify.internal.api-key:}")
    private String internalApiKey;

    @Value("${spring.security.jwt.secret:}")
    private String jwtSecret;

    @PostConstruct
    void warn() {
        List<String> defaults = defaultsInUse(internalApiKey, jwtSecret);
        if (!defaults.isEmpty()) {
            log.warn("ĐANG DÙNG BÍ MẬT MẶC ĐỊNH TRONG REPO: {}. Chỉ dùng trên máy dev, không mở cổng ra mạng ngoài. "
                    + "Khi triển khai, đặt biến môi trường riêng và chạy profile prod (SPRING_PROFILES_ACTIVE=prod).",
                    String.join(", ", defaults));
        }
    }

    static List<String> defaultsInUse(String apiKey, String jwt) {
        List<String> names = new ArrayList<>();
        if (jwt == null || jwt.isBlank() || ProductionSecretsCheck.DEV_DEFAULT_JWT_SECRET.equals(jwt.trim())) {
            names.add("JWT_SECRET");
        }
        if (apiKey == null || apiKey.isBlank() || ProductionSecretsCheck.DEV_DEFAULT_KEY.equals(apiKey)) {
            names.add("INTERNAL_API_KEY");
        }
        return names;
    }
}
