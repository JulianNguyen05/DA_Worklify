package com.worklify.api.controller;

import io.swagger.v3.oas.annotations.Hidden;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.sql.DataSource;
import java.sql.Connection;
import java.util.Map;

/**
 * Health check cho docker-compose / load balancer: 200 khi backend chạy và kết nối được MySQL, 503 nếu không.
 * Không dùng Spring Actuator để khỏi thêm thư viện chỉ cho một endpoint. Public (khai báo trong SecurityConfig).
 */
@Hidden
@RestController
@RequiredArgsConstructor
public class HealthController {

    private final DataSource dataSource;

    @GetMapping("/api/v1/health")
    public ResponseEntity<Map<String, String>> health() {
        boolean dbUp;
        try (Connection c = dataSource.getConnection()) {
            dbUp = c.isValid(2);
        } catch (Exception e) {
            dbUp = false;
        }
        return ResponseEntity.status(dbUp ? 200 : 503)
                .body(Map.of("status", dbUp ? "UP" : "DOWN", "db", dbUp ? "UP" : "DOWN"));
    }
}
