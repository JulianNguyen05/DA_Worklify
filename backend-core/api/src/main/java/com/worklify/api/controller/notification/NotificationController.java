package com.worklify.api.controller.notification;

import com.worklify.api.common.response.ApiResponse;
import com.worklify.application.common.dto.PageResponse;
import com.worklify.application.common.security.AccessControlService;
import com.worklify.application.notification.dto.NotificationResponse;
import com.worklify.application.notification.service.NotificationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;

/** Chuông thông báo. Người dùng lấy từ JWT nên chỉ xem và đánh dấu được thông báo của chính mình. */
@RestController
@RequestMapping("/api/v1/notifications")
@RequiredArgsConstructor
@Tag(name = "12. Thông báo", description = "Thông báo trong ứng dụng của người đang đăng nhập")
@PreAuthorize("hasAnyRole('CANDIDATE', 'EMPLOYER')")
public class NotificationController {

    private final NotificationService notificationService;
    private final AccessControlService accessControlService;

    @GetMapping
    @Operation(summary = "Danh sách thông báo của tôi (mới nhất trước)")
    public ApiResponse<PageResponse<NotificationResponse>> list(
            @RequestParam(name = "page", defaultValue = "0") int page,
            @RequestParam(name = "size", defaultValue = "10") int size,
            Principal principal) {
        return ApiResponse.success(notificationService.list(userId(principal), page, size));
    }

    @GetMapping("/unread-count")
    @Operation(summary = "Số thông báo chưa đọc")
    public ApiResponse<Long> unreadCount(Principal principal) {
        return ApiResponse.success(notificationService.countUnread(userId(principal)));
    }

    @PatchMapping("/{id}/read")
    @Operation(summary = "Đánh dấu một thông báo đã đọc")
    public ApiResponse<Void> markRead(@PathVariable("id") Long id, Principal principal) {
        notificationService.markRead(userId(principal), id);
        return ApiResponse.success(null);
    }

    @PatchMapping("/read-all")
    @Operation(summary = "Đánh dấu tất cả thông báo đã đọc")
    public ApiResponse<Void> markAllRead(Principal principal) {
        notificationService.markAllRead(userId(principal));
        return ApiResponse.success(null, "Đã đánh dấu tất cả là đã đọc");
    }

    private Long userId(Principal principal) {
        return accessControlService.requireUserId(principal.getName());
    }
}
