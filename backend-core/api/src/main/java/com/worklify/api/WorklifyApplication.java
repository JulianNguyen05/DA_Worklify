package com.worklify.api;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.domain.EntityScan;
import org.springframework.data.jpa.repository.config.EnableJpaAuditing;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.transaction.annotation.EnableTransactionManagement;

import java.time.ZoneId;
import java.util.TimeZone;

/**
 * Lớp khởi động (Entry point) của toàn bộ hệ thống Backend Worklify.
 */
@SpringBootApplication(scanBasePackages = {"com.worklify"})
@EnableJpaRepositories(basePackages = {"com.worklify.infrastructure.persistence.repository"})
@EntityScan(basePackages = {"com.worklify.infrastructure.persistence.entity"})
@EnableTransactionManagement
@EnableJpaAuditing
@EnableAsync // Cần cho @Async("cvExportTaskExecutor") trong CvDigitalPdfExportRunnerImpl
public class WorklifyApplication {

    /**
     * Múi giờ nghiệp vụ (hạn nộp, ngày trong báo cáo, giờ hiển thị). API trả LocalDateTime không kèm múi giờ và
     * DB lưu UTC (JDBC serverTimezone=UTC), nên JVM phải chạy cùng một múi giờ ở mọi nơi: máy dev đặt giờ Việt Nam
     * nhưng image Docker mặc định UTC, khiến giờ hiển thị lệch 7 tiếng. Đổi bằng biến APP_TIMEZONE.
     */
    static final String DEFAULT_TIMEZONE = "Asia/Ho_Chi_Minh";

    public static void main(String[] args) {
        String zone = System.getenv().getOrDefault("APP_TIMEZONE", DEFAULT_TIMEZONE);
        TimeZone.setDefault(TimeZone.getTimeZone(ZoneId.of(zone)));
        SpringApplication.run(WorklifyApplication.class, args);
    }
}
