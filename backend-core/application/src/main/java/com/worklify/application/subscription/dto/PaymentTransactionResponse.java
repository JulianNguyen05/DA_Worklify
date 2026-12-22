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
    /** Chỉ có ở giao dịch chờ thanh toán khi lên hạng: số ngày gói mới được cộng thêm từ phần còn lại của gói cũ. */
    private Long carryOverDays;
    /** Tên gói cũ được quy đổi (Pro...). */
    private String carryOverFromPlan;
}
