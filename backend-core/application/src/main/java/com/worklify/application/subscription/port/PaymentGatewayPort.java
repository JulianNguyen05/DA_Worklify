package com.worklify.application.subscription.port;

import com.worklify.domain.subscription.model.PaymentTransaction;

/**
 * Cổng thanh toán. Hiện chỉ có bản giả lập (infrastructure/payment/SimulatedPaymentGatewayAdapter);
 * khi gắn cổng thật (VNPay, MoMo...) chỉ cần thêm adapter mới cho port này.
 */
public interface PaymentGatewayPort {

    /** Tên nhà cung cấp, lưu vào payment_transactions.provider. */
    String providerName();

    /** Thực hiện thu tiền cho giao dịch; trả mã tham chiếu của cổng, lỗi thì ném exception. */
    String charge(PaymentTransaction transaction);
}
