package com.worklify.domain.referencedata.model;

import lombok.Getter;

import java.time.LocalDateTime;

/**
 * Một ứng viên đã đề xuất cùng một giá trị (đề xuất trùng được gộp vào một ReferenceValueSuggestion).
 * "level" là trình độ kỹ năng / mức độ ngôn ngữ ứng viên muốn gắn khi đề xuất được duyệt
 * (giá trị tiếng Việt như trong hồ sơ, có thể null).
 */
@Getter
public class SuggestionRequester {

    private final Long suggestionId;
    private final Long userId;
    private final String level;
    private final LocalDateTime createdAt;

    private SuggestionRequester(Long suggestionId, Long userId, String level, LocalDateTime createdAt) {
        this.suggestionId = suggestionId;
        this.userId = userId;
        this.level = level;
        this.createdAt = createdAt;
    }

    public static SuggestionRequester of(Long suggestionId, Long userId, String level) {
        if (suggestionId == null || userId == null) {
            throw new IllegalArgumentException("suggestionId và userId không được null");
        }
        String trimmed = level == null || level.isBlank() ? null : level.trim();
        return new SuggestionRequester(suggestionId, userId, trimmed, LocalDateTime.now());
    }

    public static SuggestionRequester restore(Long suggestionId, Long userId, String level, LocalDateTime createdAt) {
        return new SuggestionRequester(suggestionId, userId, level, createdAt);
    }
}
