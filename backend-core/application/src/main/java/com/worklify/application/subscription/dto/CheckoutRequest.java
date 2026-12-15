package com.worklify.application.subscription.dto;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class CheckoutRequest {
    @NotNull(message = "Vui lòng chọn gói.")
    private String tier;

    @NotNull(message = "Vui lòng chọn số tháng.")
    private Integer months;
}
