package com.worklify.api.controller.subscription;

import com.worklify.api.common.response.ApiResponse;
import com.worklify.application.subscription.dto.CheckoutRequest;
import com.worklify.application.subscription.dto.MySubscriptionResponse;
import com.worklify.application.subscription.dto.PaymentTransactionResponse;
import com.worklify.application.subscription.dto.PlanResponse;
import com.worklify.application.subscription.service.SubscriptionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;

@RestController
@RequestMapping("/api/v1/subscriptions")
@RequiredArgsConstructor
@Tag(name = "11. Gói dịch vụ", description = "Bảng giá, gói đang dùng và thanh toán (giả lập) để nâng cấp Pro/Premium")
public class SubscriptionController {

    private final SubscriptionService subscriptionService;

    @GetMapping("/plans")
    @Operation(summary = "Bảng giá công khai theo vai trò (audience = CANDIDATE | EMPLOYER)")
    public ApiResponse<List<PlanResponse>> getPlans(@RequestParam(name = "audience") String audience) {
        return ApiResponse.success(subscriptionService.getPlans(audience));
    }

    @GetMapping("/me")
    @PreAuthorize("hasAnyRole('CANDIDATE', 'EMPLOYER')")
    @Operation(summary = "Gói đang dùng, hạn mức và mức đã dùng của tài khoản đăng nhập")
    public ApiResponse<MySubscriptionResponse> getMine(Principal principal) {
        return ApiResponse.success(subscriptionService.getMySubscription(principal.getName()));
    }

    @GetMapping("/me/transactions")
    @PreAuthorize("hasAnyRole('CANDIDATE', 'EMPLOYER')")
    @Operation(summary = "Lịch sử giao dịch mua gói (50 giao dịch gần nhất)")
    public ApiResponse<List<PaymentTransactionResponse>> getMyTransactions(Principal principal) {
        return ApiResponse.success(subscriptionService.getMyTransactions(principal.getName()));
    }

    @PostMapping("/checkout")
    @PreAuthorize("hasAnyRole('CANDIDATE', 'EMPLOYER')")
    @Operation(summary = "Tạo giao dịch chờ thanh toán cho gói và số tháng đã chọn (1, 3, 12)")
    public ApiResponse<PaymentTransactionResponse> checkout(@Valid @RequestBody CheckoutRequest request, Principal principal) {
        return ApiResponse.success(subscriptionService.checkout(principal.getName(), request.getTier(), request.getMonths()),
                "Đã tạo đơn thanh toán");
    }

    @GetMapping("/checkout/{transactionId}")
    @PreAuthorize("hasAnyRole('CANDIDATE', 'EMPLOYER')")
    @Operation(summary = "Xem một giao dịch của mình")
    public ApiResponse<PaymentTransactionResponse> getCheckout(@PathVariable("transactionId") Long transactionId, Principal principal) {
        return ApiResponse.success(subscriptionService.getMyTransaction(principal.getName(), transactionId));
    }

    @PostMapping("/checkout/{transactionId}/pay")
    @PreAuthorize("hasAnyRole('CANDIDATE', 'EMPLOYER')")
    @Operation(summary = "Thanh toán (giả lập) giao dịch đang chờ và kích hoạt gói")
    public ApiResponse<PaymentTransactionResponse> pay(@PathVariable("transactionId") Long transactionId, Principal principal) {
        return ApiResponse.success(subscriptionService.confirmPayment(principal.getName(), transactionId),
                "Thanh toán thành công, gói đã được kích hoạt");
    }

    @PostMapping("/checkout/{transactionId}/cancel")
    @PreAuthorize("hasAnyRole('CANDIDATE', 'EMPLOYER')")
    @Operation(summary = "Huỷ giao dịch đang chờ thanh toán")
    public ApiResponse<PaymentTransactionResponse> cancel(@PathVariable("transactionId") Long transactionId, Principal principal) {
        return ApiResponse.success(subscriptionService.cancelCheckout(principal.getName(), transactionId), "Đã huỷ đơn thanh toán");
    }
}
