package com.worklify.domain.chat.model;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

/** Một cuộc trò chuyện của người dùng với chatbot. Tiêu đề lấy từ câu hỏi đầu tiên. */
@Getter
@Builder
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class ChatConversation {

    public static final int MAX_TITLE_LENGTH = 80;

    private Long id;
    private Long userId;
    private String title;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    public static ChatConversation start(Long userId, String firstMessage) {
        if (userId == null) {
            throw new IllegalArgumentException("Thiếu người dùng của cuộc trò chuyện.");
        }
        LocalDateTime now = LocalDateTime.now();
        return ChatConversation.builder()
                .userId(userId)
                .title(titleFrom(firstMessage))
                .createdAt(now)
                .updatedAt(now)
                .build();
    }

    public boolean isOwnedBy(Long userId) {
        return this.userId != null && this.userId.equals(userId);
    }

    /** Có tin nhắn mới: đưa cuộc trò chuyện lên đầu danh sách. */
    public void touch() {
        this.updatedAt = LocalDateTime.now();
    }

    static String titleFrom(String message) {
        String text = message == null ? "" : message.strip().replaceAll("\\s+", " ");
        if (text.isEmpty()) {
            return "Cuộc trò chuyện mới";
        }
        return text.length() <= MAX_TITLE_LENGTH ? text : text.substring(0, MAX_TITLE_LENGTH - 1).stripTrailing() + "…";
    }
}
