package com.worklify.application.subscription.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class AdminSetPlanRequest {
    /** FREE = thu hồi gói. */
    @NotNull(message = "Vui lòng chọn gói.")
    private String tier;

    @Min(value = 1, message = "Số tháng tối thiểu là 1.")
    @Max(value = 36, message = "Số tháng tối đa là 36.")
    private Integer months;
}
