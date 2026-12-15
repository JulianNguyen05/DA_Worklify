package com.worklify.application.subscription.service;

import com.worklify.application.subscription.dto.MySubscriptionResponse;
import com.worklify.application.subscription.dto.PaymentTransactionResponse;
import com.worklify.application.subscription.dto.PlanResponse;

import java.util.List;

public interface SubscriptionService {

    /** Bảng giá công khai theo vai trò (CANDIDATE/EMPLOYER). */
    List<PlanResponse> getPlans(String audience);

    MySubscriptionResponse getMySubscription(String email);

    /** Tạo giao dịch chờ thanh toán. */
    PaymentTransactionResponse checkout(String email, String tier, int months);

    PaymentTransactionResponse getMyTransaction(String email, Long transactionId);

    /** Thanh toán (giả lập) giao dịch đang chờ và kích hoạt gói. Gọi lại khi đã PAID thì trả kết quả cũ. */
    PaymentTransactionResponse confirmPayment(String email, Long transactionId);

    PaymentTransactionResponse cancelCheckout(String email, Long transactionId);

    List<PaymentTransactionResponse> getMyTransactions(String email);

    /** Admin cấp gói (ghi đè) hoặc thu hồi (tier = FREE). */
    MySubscriptionResponse setPlanByAdmin(Long adminId, Long userId, String tier, Integer months);
}
