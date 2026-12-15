package com.worklify.application.subscription.dto;

import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@Builder
public class PaymentTransactionResponse {
    private Long id;
    private String tier;
    private String planName;
    private int months;
    private long amount;
    private String status;
    private String provider;
    private String providerRef;
    private LocalDateTime createdAt;
    private LocalDateTime paidAt;
}
