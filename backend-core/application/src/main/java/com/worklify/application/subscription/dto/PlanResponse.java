package com.worklify.application.subscription.dto;

import lombok.Builder;
import lombok.Data;

import java.util.Map;

@Data
@Builder
public class PlanResponse {
    private String audience;
    private String tier;
    private String name;
    private long monthlyPrice;
    /** Hạn mức theo tính năng: số lượng (-1 = không giới hạn) hoặc 0/1. */
    private Map<String, Integer> limits;
    /** Giá theo số tháng (đã trừ giảm giá): {1: ..., 3: ..., 12: ...}. */
    private Map<Integer, Long> prices;
}
