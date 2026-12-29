package com.worklify.api.controller.auth;

import com.worklify.api.common.response.ApiResponse;
import com.worklify.application.auth.dto.*;
import com.worklify.application.auth.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Map; // THÊM IMPORT NÀY

@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
@Tag(name = "01. Xác thực", description = "Các API Đăng nhập, Đăng ký và Quản lý bảo mật")
public class AuthController {

    private final AuthService authService;

    @PostMapping("/register")
    @Operation(summary = "Đăng ký tài khoản mới (Ứng viên / Nhà tuyển dụng)")
    public ApiResponse<UserResponse> register(@Valid @RequestBody RegisterRequest request) {
        UserResponse response = authService.register(request);
        return ApiResponse.success(response, "Đăng ký tài khoản thành công");
    }

    @PostMapping("/login")
    @Operation(summary = "Đăng nhập hệ thống cấp JWT Token")
    public ApiResponse<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        AuthResponse response = authService.login(request);
        return ApiResponse.success(response, "Đăng nhập thành công");
    }

    @PostMapping("/login/mfa")
    @Operation(summary = "Bước 2 khi đăng nhập tài khoản bật MFA: gửi mfaToken + mã 6 số nhận qua email để lấy JWT")
    public ApiResponse<AuthResponse> verifyMfa(@Valid @RequestBody MfaVerifyRequest request) {
        return ApiResponse.success(authService.verifyMfa(request), "Đăng nhập thành công");
    }

    @PostMapping("/{userId}/mfa/enable")
    @PreAuthorize("isAuthenticated() and @accessControl.isSelf(#userId, authentication.name)")
    @Operation(summary = "Bật xác thực 2 lớp: từ lần đăng nhập sau phải nhập mã gửi qua email (phải nhập lại mật khẩu)")
    public ApiResponse<Void> enableMfa(@PathVariable("userId") Long userId,
                                       @Valid @RequestBody ConfirmPasswordRequest request) {
        authService.enableMfa(userId, request);
        return ApiResponse.success(null, "Đã bật xác thực 2 lớp. Lần đăng nhập sau bạn sẽ nhận mã qua email.");
    }

    @PostMapping("/{userId}/mfa/disable")
    @PreAuthorize("isAuthenticated() and @accessControl.isSelf(#userId, authentication.name)")
    @Operation(summary = "Tắt xác thực 2 lớp (phải nhập lại mật khẩu)")
    public ApiResponse<Void> disableMfa(@PathVariable("userId") Long userId,
                                        @Valid @RequestBody ConfirmPasswordRequest request) {
        authService.disableMfa(userId, request);
        return ApiResponse.success(null, "Đã tắt xác thực 2 lớp.");
    }

    @PostMapping("/reset-password")
    @Operation(summary = "Đặt mật khẩu mới bằng mã trong link email quên mật khẩu")
    public ApiResponse<Void> resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        authService.resetPassword(request);
        return ApiResponse.success(null, "Đặt lại mật khẩu thành công, vui lòng đăng nhập bằng mật khẩu mới.");
    }

    // ========== BỔ SUNG API QUÊN MẬT KHẨU ==========
    @PostMapping("/forgot-password")
    @Operation(summary = "Yêu cầu khôi phục mật khẩu")
    public ApiResponse<Void> forgotPassword(@RequestBody Map<String, String> request) {
        String email = request.get("email");

        if (email == null || email.trim().isEmpty()) {
            throw new IllegalArgumentException("Email không được để trống.");
        }

        // Gọi xuống tầng Service để xử lý
        authService.forgotPassword(email);

        return ApiResponse.success(null, "Nếu email đã đăng ký, bạn sẽ nhận được liên kết đặt lại mật khẩu trong vài phút.");
    }

    // ========== BỔ SUNG API ĐỔI MẬT KHẨU ==========
    @PutMapping("/{userId}/password")
    @PreAuthorize("isAuthenticated() and @accessControl.isSelf(#userId, authentication.name)")
    @Operation(summary = "Đổi mật khẩu người dùng")
    public ApiResponse<com.worklify.application.auth.dto.AuthResponse> changePassword(
            @PathVariable("userId") Long userId, // <--- THÊM "userId" VÀO ĐÂY
            @Valid @RequestBody ChangePasswordRequest request) {

        // Trả phiên mới: các thiết bị khác bị đăng xuất, thiết bị này dùng token mới
        return ApiResponse.success(authService.changePassword(userId, request),
                "Đổi mật khẩu thành công. Các thiết bị khác đã bị đăng xuất.");
    }
}