package com.worklify.api.controller.jobapplication;

import com.worklify.api.common.response.ApiResponse;
import com.worklify.application.common.security.AccessControlService;
import com.worklify.application.jobapplication.dto.ApplicationResponse;
import com.worklify.application.jobapplication.dto.InterviewRequest;
import com.worklify.application.jobapplication.dto.InterviewResponseRequest;
import com.worklify.application.jobapplication.service.InterviewService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;

@RestController
@RequestMapping("/api/v1/applications")
@RequiredArgsConstructor
@Tag(name = "06. Đơn ứng tuyển", description = "Quản lý nộp hồ sơ")
public class InterviewController {

    private final InterviewService interviewService;
    private final AccessControlService accessControlService;

    @PutMapping("/employers/{companyId}/{applicationId}/interview")
    @PreAuthorize("hasRole('EMPLOYER') and @accessControl.ownsCompany(#companyId, authentication.name)")
    @Operation(summary = "Đặt lịch phỏng vấn (đơn chuyển sang INTERVIEW_SCHEDULED) hoặc sửa lịch đã gửi; báo ứng viên bằng chuông và email")
    public ApiResponse<ApplicationResponse> schedule(
            @PathVariable("companyId") Long companyId,
            @PathVariable("applicationId") Long applicationId,
            @Valid @RequestBody InterviewRequest request) {
        return ApiResponse.success(interviewService.schedule(companyId, applicationId, request),
                "Đã gửi lịch phỏng vấn cho ứng viên");
    }

    @PostMapping("/{id}/interview/response")
    @PreAuthorize("hasRole('CANDIDATE')")
    @Operation(summary = "Ứng viên xác nhận (CONFIRM) hoặc xin đổi lịch phỏng vấn (REQUEST_CHANGE, bắt buộc có lời nhắn)")
    public ApiResponse<ApplicationResponse> respond(
            @PathVariable("id") Long id,
            @Valid @RequestBody InterviewResponseRequest request,
            Principal principal) {
        Long userId = accessControlService.requireUserId(principal.getName());
        return ApiResponse.success(interviewService.respond(userId, id, request), "Đã gửi trả lời cho nhà tuyển dụng");
    }
}
