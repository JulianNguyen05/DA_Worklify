package com.worklify.infrastructure.persistence.adapter;

import java.util.Locale;

/**
 * Mẫu tìm "chứa từ khoá" cho câu LIKE: chữ thường, escape ký tự đại diện bằng '!' (câu JPQL phải có
 * {@code LIKE :kw ESCAPE '!'}). Nhờ vậy gõ "%" hay "_" được tìm đúng ký tự đó thay vì khớp mọi dòng.
 */
public final class LikePatterns {

    private LikePatterns() {
    }

    /** null khi từ khoá trống (câu truy vấn bỏ qua điều kiện). */
    public static String contains(String keyword) {
        if (keyword == null || keyword.isBlank()) return null;
        String escaped = keyword.trim().toLowerCase(Locale.ROOT)
                .replace("!", "!!").replace("%", "!%").replace("_", "!_");
        return "%" + escaped + "%";
    }
}
