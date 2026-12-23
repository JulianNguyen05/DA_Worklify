package com.worklify.domain.notification.model;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

/** Thông báo trong ứng dụng (chuông ở thanh trên), thuộc về đúng một người dùng. */
@Getter
@Builder
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class Notification {
    public static final int MAX_TITLE = 255;
    public static final int MAX_MESSAGE = 1000;

    private Long id;
    private Long userId;
    private String title;
    private String message;
    /** Đường dẫn nội bộ của frontend, ví dụ /candidate/applications. */
    private String link;
    private LocalDateTime createdAt;
    /** null = chưa đọc. */
    private LocalDateTime readAt;

    public static Notification create(Long userId, String title, String message, String link) {
        if (userId == null || title == null || title.isBlank()) {
            throw new IllegalArgumentException("Thông báo phải có người nhận và tiêu đề.");
        }
        return Notification.builder()
                .userId(userId)
                .title(cut(title, MAX_TITLE))
                .message(cut(message, MAX_MESSAGE))
                .link(link)
                .createdAt(LocalDateTime.now())
                .build();
    }

    private static String cut(String s, int max) {
        return s == null || s.length() <= max ? s : s.substring(0, max - 1) + "…";
    }
}
