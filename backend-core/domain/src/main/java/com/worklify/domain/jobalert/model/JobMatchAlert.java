package com.worklify.domain.jobalert.model;

import java.time.LocalDateTime;

/** Một tin đã được báo cho ứng viên. Mỗi cặp (ứng viên, tin) chỉ báo một lần. */
public record JobMatchAlert(Long id, Long userId, Long jobId, int score, String missingSkills, LocalDateTime createdAt) {

    /** Độ dài cột missing_skills. */
    public static final int MAX_MISSING_SKILLS = 500;
}
