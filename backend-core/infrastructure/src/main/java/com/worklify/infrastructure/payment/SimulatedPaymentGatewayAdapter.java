package com.worklify.infrastructure.payment;

import com.worklify.application.subscription.port.PaymentGatewayPort;
import com.worklify.domain.subscription.model.PaymentTransaction;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Cổng thanh toán GIẢ LẬP cho đồ án: không thu tiền thật, luôn thành công và trả mã tham chiếu ngẫu nhiên.
 * Gắn cổng thật thì viết adapter khác cho PaymentGatewayPort và bỏ @Component ở đây.
 */
@Component
public class SimulatedPaymentGatewayAdapter implements PaymentGatewayPort {

    @Override
    public String providerName() {
        return "SIMULATED";
    }

    @Override
    public String charge(PaymentTransaction transaction) {
        return "SIM-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
    }
}
