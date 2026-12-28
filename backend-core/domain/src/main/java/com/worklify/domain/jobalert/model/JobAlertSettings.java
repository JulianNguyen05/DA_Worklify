package com.worklify.domain.jobalert.model;

/** Cài đặt báo việc hợp của ứng viên; chưa lưu lần nào thì dùng {@link #defaults}. */
public record JobAlertSettings(Long userId, boolean enabled, boolean emailEnabled, int minScore) {

    /** Khớp mức "Phù hợp cao" của giao diện (getMatchLevel). */
    public static final int DEFAULT_MIN_SCORE = 75;
    public static final int LOWEST_MIN_SCORE = 50;
    public static final int HIGHEST_MIN_SCORE = 90;

    public JobAlertSettings {
        if (userId == null) {
            throw new IllegalArgumentException("Thiếu người dùng.");
        }
        if (minScore < LOWEST_MIN_SCORE || minScore > HIGHEST_MIN_SCORE) {
            throw new IllegalArgumentException(
                    "Mức điểm báo việc phải từ " + LOWEST_MIN_SCORE + " đến " + HIGHEST_MIN_SCORE + ".");
        }
    }

    public static JobAlertSettings defaults(Long userId) {
        return new JobAlertSettings(userId, true, true, DEFAULT_MIN_SCORE);
    }

    public boolean accepts(double score) {
        return enabled && score >= minScore;
    }
}
