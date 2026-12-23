package com.worklify.api.controller.admin;

import com.worklify.api.common.response.ApiResponse;
import com.worklify.application.admin.dto.*;
import com.worklify.application.admin.service.AdminReportService;
import com.worklify.application.admin.service.AdminService;
import com.worklify.application.auth.dto.UserResponse;
import com.worklify.application.common.dto.PageResponse;
import com.worklify.application.common.security.AccessControlService;
import com.worklify.application.employer.dto.CompanyProfileResponse;
import com.worklify.application.referencedata.dto.SuggestionResponse;
import com.worklify.domain.common.DomainPageable;
import com.worklify.domain.employer.model.VerificationStatus;
import com.worklify.domain.job.model.JobStatus;
import com.worklify.domain.referencedata.model.SuggestionStatus;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
@Tag(name = "07. Quản trị", description = "Quản trị hệ thống, Kiểm duyệt và Báo cáo")
@PreAuthorize("hasRole('ADMIN')") // Khóa toàn bộ class bằng role ADMIN
public class AdminController {

    private final AdminService adminService;
    private final AdminReportService adminReportService;
    private final AccessControlService accessControl;
    private final com.worklify.application.subscription.service.SubscriptionService subscriptionService;

    private static final int MAX_PAGE_SIZE = 100;

    /** Phân trang từ tham số query; trang âm về 0, cỡ trang giới hạn 1..100. */
    private static DomainPageable pageable(int page, int size) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        return new DomainPageable() {
            @Override
            public int getPageNumber() { return safePage; }
            @Override
            public int getPageSize() { return safeSize; }
            @Override
            public org.springframework.data.domain.Pageable toSpringPageable() {
                return org.springframework.data.domain.PageRequest.of(safePage, safeSize);
            }
        };
    }

    /** Admin đang đăng nhập, ghi vào nhật ký hệ thống thay cho một id cố định. */
    private Long adminId(Principal principal) {
        return accessControl.requireUserId(principal.getName());
    }

    @GetMapping("/dashboard")
    @Operation(summary = "Lấy các chỉ số thống kê tổng quan (Dashboard)")
    public ApiResponse<DashboardStatsResponse> getStats() {
        return ApiResponse.success(adminService.getDashboardStats());
    }

    @GetMapping("/reports")
    @Operation(summary = "Báo cáo thống kê theo khoảng ngày: USERS (tài khoản mới), JOBS (tin mới), APPLICATIONS (đơn ứng tuyển), REVENUE (giao dịch đã thanh toán)")
    public ApiResponse<AdminReportResponse> getReport(
            @RequestParam("type") String type,
            @RequestParam("from") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam("to") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ApiResponse.success(adminReportService.getReport(type, from, to));
    }

    @GetMapping("/reports/overview")
    @Operation(summary = "Số liệu tổng hợp theo khoảng ngày (tối đa 366 ngày), so với kỳ liền trước")
    public ApiResponse<AdminReportOverview> getReportOverview(
            @RequestParam("from") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam("to") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ApiResponse.success(adminReportService.getOverview(from, to));
    }

    // ==========================================
    // TIN TUYỂN DỤNG
    // ==========================================
    @GetMapping("/jobs")
    @Operation(summary = "Danh sách tin tuyển dụng theo trạng thái (mặc định PENDING)")
    public ApiResponse<PageResponse<AdminJobResponse>> getJobs(
            @RequestParam(value = "status", required = false) JobStatus status,
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "10") int size) {
        return ApiResponse.success(adminService.getJobsByStatus(status, pageable(page, size)));
    }

    @PatchMapping("/jobs/{jobId}/moderate")
    @Operation(summary = "Duyệt hoặc từ chối tin tuyển dụng đang chờ duyệt (từ chối phải có lý do)")
    public ApiResponse<Void> moderateJob(
            @PathVariable("jobId") Long jobId,
            @RequestBody JobModerationRequest request,
            Principal principal) {
        boolean isApprove = com.worklify.application.admin.dto.ModerationAction.isApprove(request.getAction());
        adminService.moderateJob(adminId(principal), jobId, isApprove, request.getReason(), request.getContentVersion());
        return ApiResponse.success(null, isApprove ? "Đã duyệt tin tuyển dụng" : "Đã từ chối tin tuyển dụng");
    }

    // ==========================================
    // DOANH NGHIỆP
    // ==========================================
    @GetMapping("/companies")
    @Operation(summary = "Danh sách hồ sơ doanh nghiệp theo trạng thái xác minh (mặc định PENDING)")
    public ApiResponse<PageResponse<CompanyProfileResponse>> getCompanies(
            @RequestParam(value = "status", required = false) VerificationStatus status,
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "10") int size) {
        return ApiResponse.success(adminService.getCompaniesByStatus(status, pageable(page, size)));
    }

    @PatchMapping("/companies/{companyId}/moderate")
    @Operation(summary = "Duyệt hoặc từ chối hồ sơ doanh nghiệp đang chờ duyệt (từ chối phải có lý do)")
    public ApiResponse<Void> moderateCompany(
            @PathVariable("companyId") Long companyId,
            @RequestBody CompanyModerationRequest request,
            Principal principal) {
        boolean isApprove = com.worklify.application.admin.dto.ModerationAction.isApprove(request.getAction());
        adminService.moderateCompany(adminId(principal), companyId, isApprove, request.getReason(), request.getContentVersion());
        return ApiResponse.success(null, isApprove ? "Đã duyệt hồ sơ doanh nghiệp" : "Đã từ chối hồ sơ doanh nghiệp");
    }

    // ==========================================
    // NGƯỜI DÙNG
    // ==========================================
    @GetMapping("/users")
    @Operation(summary = "Danh sách người dùng: lọc theo vai trò, tìm theo email/tên, phân trang")
    public ApiResponse<PageResponse<UserResponse>> getAllUsers(
            @RequestParam(value = "keyword", required = false) String keyword,
            @RequestParam(value = "role", required = false) com.worklify.domain.auth.model.Role role,
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "10") int size) {

        return ApiResponse.success(adminService.getAllUsers(keyword, role, pageable(page, size)));
    }

    @PatchMapping("/users/{userId}/ban")
    @Operation(summary = "Khóa tài khoản người dùng vi phạm")
    public ApiResponse<Void> banUser(@PathVariable("userId") Long userId, Principal principal) {
        adminService.banUser(adminId(principal), userId);
        return ApiResponse.success(null, "Đã khóa tài khoản người dùng");
    }

    @PatchMapping("/users/{userId}/unban")
    @Operation(summary = "Mở khóa tài khoản người dùng")
    public ApiResponse<Void> unbanUser(@PathVariable("userId") Long userId, Principal principal) {
        adminService.unbanUser(adminId(principal), userId);
        return ApiResponse.success(null, "Đã mở khóa tài khoản người dùng");
    }

    @PutMapping("/users/{userId}/plan")
    @Operation(summary = "Cấp gói Pro/Premium cho người dùng (cùng gói thì cộng dồn, lên gói thì quy đổi phần còn lại) hoặc thu hồi (tier = FREE)")
    public ApiResponse<com.worklify.application.subscription.dto.MySubscriptionResponse> setUserPlan(
            @PathVariable("userId") Long userId,
            @Valid @RequestBody com.worklify.application.subscription.dto.AdminSetPlanRequest request,
            Principal principal) {
        return ApiResponse.success(subscriptionService.setPlanByAdmin(adminId(principal), userId, request.getTier(), request.getMonths()),
                "Đã cập nhật gói của người dùng");
    }

    // ==========================================
    // DANH MỤC KỸ NĂNG / NGÔN NGỮ
    // ==========================================
    @GetMapping("/reference-values")
    @Operation(summary = "Danh sách giá trị danh mục (SKILL/LANGUAGE) kèm số hồ sơ đang dùng")
    public ApiResponse<List<ReferenceValueAdminResponse>> getReferenceValues(
            @RequestParam("type") String type,
            @RequestParam(value = "keyword", required = false, defaultValue = "") String keyword) {
        return ApiResponse.success(adminService.getReferenceValues(type, keyword));
    }

    @PostMapping("/reference-values")
    @Operation(summary = "Thêm giá trị danh mục mới")
    public ApiResponse<ReferenceValueAdminResponse> createReferenceValue(
            @Valid @RequestBody MasterDataRequest request, Principal principal) {
        return ApiResponse.success(
                adminService.createReferenceValue(adminId(principal), request.getType(), request.getName()),
                "Đã thêm vào danh mục");
    }

    @PutMapping("/reference-values/{id}")
    @Operation(summary = "Đổi tên giá trị danh mục (áp dụng cho mọi hồ sơ đang dùng)")
    public ApiResponse<ReferenceValueAdminResponse> renameReferenceValue(
            @PathVariable("id") Long id, @Valid @RequestBody MasterDataRequest request, Principal principal) {
        return ApiResponse.success(
                adminService.renameReferenceValue(adminId(principal), id, request.getName()),
                "Đã đổi tên");
    }

    @DeleteMapping("/reference-values/{id}")
    @Operation(summary = "Xóa giá trị danh mục (chỉ khi chưa hồ sơ nào dùng)")
    public ApiResponse<Void> deleteReferenceValue(@PathVariable("id") Long id, Principal principal) {
        adminService.deleteReferenceValue(adminId(principal), id);
        return ApiResponse.success(null, "Đã xóa khỏi danh mục");
    }

    // ==========================================
    // DUYỆT ĐỀ XUẤT SKILL/LANGUAGE (ReferenceValueSuggestion)
    // ==========================================
    @GetMapping("/suggestions")
    @Operation(summary = "Lấy danh sách đề xuất Skill/Language theo trạng thái (mặc định PENDING)")
    public ApiResponse<PageResponse<SuggestionResponse>> getSuggestions(
            @RequestParam(value = "status", required = false) SuggestionStatus status,
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "10") int size) {
        return ApiResponse.success(adminService.getSuggestions(status, pageable(page, size)));
    }

    @PatchMapping("/suggestions/{suggestionId}/approve")
    @Operation(summary = "Duyệt đề xuất — áp dụng vào danh mục (kỹ năng ứng viên đã tự thêm thì chỉ xác nhận giữ lại)")
    public ApiResponse<SuggestionResponse> approveSuggestion(
            @PathVariable("suggestionId") Long suggestionId, Principal principal) {
        return ApiResponse.success(adminService.approveSuggestion(adminId(principal), suggestionId), "Đã duyệt đề xuất");
    }

    @PatchMapping("/suggestions/{suggestionId}/reject")
    @Operation(summary = "Từ chối đề xuất, kèm lý do; kỹ năng ứng viên đã tự thêm sẽ được gộp vào replaceWithId hoặc gỡ khỏi hồ sơ")
    public ApiResponse<SuggestionResponse> rejectSuggestion(
            @PathVariable("suggestionId") Long suggestionId,
            @RequestBody SuggestionModerationRequest request,
            Principal principal) {
        return ApiResponse.success(
                adminService.rejectSuggestion(adminId(principal), suggestionId,
                        request.getReviewNote(), request.getReplaceWithId()),
                "Đã từ chối đề xuất"
        );
    }
}
