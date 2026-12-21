package com.worklify.application.subscription;

import com.worklify.domain.auth.model.Role;

/**
 * Các tính năng bị giới hạn theo gói. Giá trị trong {@link PlanCatalog}:
 * số lượng (-1 = không giới hạn) hoặc 0/1 cho tính năng bật/tắt.
 */
public enum PlanFeature {
    CV_LIMIT(Role.CANDIDATE, "Số CV lưu được"),
    AI_ADVICE_PER_MONTH(Role.CANDIDATE, "Lượt AI gợi ý sửa hồ sơ mỗi tháng"),
    PREMIUM_TEMPLATES(Role.CANDIDATE, "Mẫu CV cao cấp"),
    CHATBOT_PER_MONTH(Role.CANDIDATE, "Câu hỏi chatbot mỗi tháng"),
    OPEN_JOB_LIMIT(Role.EMPLOYER, "Số tin tuyển dụng đang mở"),
    AI_RANKING(Role.EMPLOYER, "AI xếp hạng hồ sơ ứng tuyển"),
    CANDIDATE_SEARCH(Role.EMPLOYER, "Tìm kiếm ứng viên"),
    EMPLOYER_CHATBOT_PER_MONTH(Role.EMPLOYER, "Câu hỏi chatbot mỗi tháng");

    private final Role audience;
    private final String label;

    PlanFeature(Role audience, String label) {
        this.audience = audience;
        this.label = label;
    }

    /** Hạn mức câu hỏi chatbot ứng với vai trò (mỗi tính năng chỉ thuộc một vai trò). */
    public static PlanFeature chatbotFor(Role role) {
        return role == Role.EMPLOYER ? EMPLOYER_CHATBOT_PER_MONTH : CHATBOT_PER_MONTH;
    }

    public Role audience() {
        return audience;
    }

    public String label() {
        return label;
    }
}
