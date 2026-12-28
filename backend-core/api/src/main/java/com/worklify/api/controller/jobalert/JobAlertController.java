package com.worklify.api.controller.jobalert;

import com.worklify.api.common.response.ApiResponse;
import com.worklify.application.common.security.AccessControlService;
import com.worklify.application.jobalert.dto.JobAlertResponse;
import com.worklify.application.jobalert.dto.JobAlertSettingsDto;
import com.worklify.application.jobalert.service.JobAlertService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;

/** Báo việc hợp. Người dùng lấy từ JWT nên chỉ xem và sửa được cài đặt của chính mình. */
@RestController
@RequestMapping("/api/v1/job-alerts")
@RequiredArgsConstructor
@Tag(name = "15. Báo việc hợp", description = "Tin mới hợp với hồ sơ ứng viên và cài đặt nhận báo")
@PreAuthorize("hasRole('CANDIDATE')")
public class JobAlertController {

    private final JobAlertService jobAlertService;
    private final AccessControlService accessControlService;

    @GetMapping
    @Operation(summary = "Tin mới hợp với tôi, còn nhận hồ sơ và chưa ứng tuyển (mới nhất trước, tối đa 20)")
    public ApiResponse<List<JobAlertResponse>> getMyAlerts(
            @RequestParam(name = "size", defaultValue = "5") int size, Principal principal) {
        return ApiResponse.success(jobAlertService.getMyAlerts(userId(principal), size));
    }

    @GetMapping("/settings")
    @Operation(summary = "Cài đặt báo việc hợp của tôi")
    public ApiResponse<JobAlertSettingsDto> getSettings(Principal principal) {
        return ApiResponse.success(jobAlertService.getSettings(userId(principal)));
    }

    @PutMapping("/settings")
    @Operation(summary = "Đổi cài đặt báo việc hợp: bật/tắt, nhận email, mức điểm (50-90)")
    public ApiResponse<JobAlertSettingsDto> updateSettings(@Valid @RequestBody JobAlertSettingsDto request, Principal principal) {
        return ApiResponse.success(jobAlertService.updateSettings(userId(principal), request), "Đã lưu cài đặt báo việc");
    }

    private Long userId(Principal principal) {
        return accessControlService.requireUserId(principal.getName());
    }
}
