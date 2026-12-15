package com.worklify.application.subscription.dto;

import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;
import java.util.Map;

@Data
@Builder
public class MySubscriptionResponse {
    private String role;
    private String tier;
    private String planName;
    private LocalDateTime startedAt;
    /** null khi đang ở gói Miễn phí. */
    private LocalDateTime expiresAt;
    private Map<String, Integer> limits;
    /** Mức đã dùng: CV_LIMIT = số CV, OPEN_JOB_LIMIT = số tin đang mở, AI_ADVICE_PER_MONTH = lượt tháng này. */
    private Map<String, Long> usage;
}
