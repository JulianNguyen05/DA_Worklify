package com.worklify.application.common.port;

import java.util.Locale;

/**
 * Cách backend-ml đọc CV trơn (tham số llm của POST /parser/extract):
 * AUTO nhờ LLM đọc thêm khi bộ luật đọc được ít, ON luôn nhờ LLM (chậm, 30–120 giây), OFF chỉ dùng bộ luật.
 */
public enum CvParsingMode {
    AUTO, ON, OFF;

    public String apiValue() {
        return name().toLowerCase(Locale.ROOT);
    }

    /** Đọc từ tham số request (không phân biệt hoa/thường, trống = AUTO); giá trị lạ → 400. */
    public static CvParsingMode parse(String value) {
        if (value == null || value.isBlank()) {
            return AUTO;
        }
        try {
            return valueOf(value.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Tham số llm chỉ nhận auto, on hoặc off.");
        }
    }
}
