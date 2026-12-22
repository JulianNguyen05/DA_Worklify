package com.worklify.api.controller.employer;

import com.worklify.api.common.response.ApiResponse;
import com.worklify.application.common.dto.PageResponse;
import com.worklify.application.employer.dto.CompanyProfileRequest;
import com.worklify.application.employer.dto.CompanyProfileResponse;
import com.worklify.application.employer.service.EmployerService;
import com.worklify.application.common.security.AccessControlService;
import com.worklify.domain.common.DomainPageable;
import com.worklify.domain.common.SearchPageable;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.security.Principal;

@RestController
@RequestMapping("/api/v1/employers")
@RequiredArgsConstructor
@Tag(name = "03. Nhà tuyển dụng", description = "Quản lý hồ sơ Doanh nghiệp")
public class EmployerController {

    private final EmployerService employerService;
    private final AccessControlService accessControl;

    @PostMapping("/{userId}/profile")
    @PreAuthorize("hasRole('EMPLOYER') and @accessControl.isSelf(#userId, authentication.name)")
    @Operation(summary = "Tạo hồ sơ doanh nghiệp")
    public ApiResponse<CompanyProfileResponse> createProfile(
            @PathVariable("userId") Long userId,
            @Valid @RequestBody CompanyProfileRequest request) {
        return ApiResponse.success(employerService.createProfile(userId, request), "Tạo hồ sơ thành công");
    }

    @PutMapping("/{userId}/profile")
    @PreAuthorize("hasRole('EMPLOYER') and @accessControl.isSelf(#userId, authentication.name)")
    @Operation(summary = "Cập nhật hồ sơ doanh nghiệp")
    public ApiResponse<CompanyProfileResponse> updateProfile(
            @PathVariable("userId") Long userId,
            @Valid @RequestBody CompanyProfileRequest request) {
        return ApiResponse.success(employerService.updateProfile(userId, request), "Cập nhật hồ sơ thành công");
    }

    @GetMapping("/{userId}/profile")
    @PreAuthorize("hasRole('ADMIN') or @accessControl.isSelf(#userId, authentication.name)")
    @Operation(summary = "Chủ doanh nghiệp xem hồ sơ của mình (kèm trạng thái duyệt và lý do từ chối)")
    public ApiResponse<CompanyProfileResponse> getProfile(@PathVariable("userId") Long userId) {
        return ApiResponse.success(employerService.getProfileByUserId(userId));
    }

    @PostMapping(value = "/{userId}/logo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('EMPLOYER') and @accessControl.isSelf(#userId, authentication.name)")
    @Operation(summary = "Tải lên logo doanh nghiệp")
    public ApiResponse<CompanyProfileResponse> uploadLogo(
            @PathVariable("userId") Long userId,
            @RequestPart("file") MultipartFile file) {
        return ApiResponse.success(employerService.uploadLogo(userId, file), "Tải lên logo thành công");
    }

    @PostMapping("/{companyId}/like")
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Thích / Bỏ thích công ty (người đang đăng nhập)")
    public ApiResponse<Void> toggleLikeCompany(
            @PathVariable("companyId") Long companyId,
            Principal principal) {
        employerService.toggleLikeCompany(accessControl.requireUserId(principal.getName()), companyId);
        return ApiResponse.success(null, "Thao tác thả tim thành công");
    }

    @GetMapping
    @Operation(summary = "Lấy danh sách tất cả doanh nghiệp (Công ty nổi bật)")
    public ApiResponse<PageResponse<CompanyProfileResponse>> getAllEmployers(
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "5") int size,
            @RequestParam(value = "keyword", required = false) String keyword,
            Principal principal) {
        // Khách chưa đăng nhập: principal = null (không có trạng thái "đã thích")
        Long userId = principal == null ? null : accessControl.requireUserId(principal.getName());
        DomainPageable pageable = new SearchPageable(Math.max(page, 0), Math.min(Math.max(size, 1), 100));
        return ApiResponse.success(employerService.getAllProfiles(keyword, pageable, userId));
    }

    @GetMapping("/company/{companyId}")
    @Operation(summary = "Xem hồ sơ doanh nghiệp theo CompanyProfile.id (Public)")
    public ApiResponse<CompanyProfileResponse> getProfileByCompanyId(
            @PathVariable("companyId") Long companyId,
            Authentication authentication) {
        boolean privileged = authentication != null && authentication.isAuthenticated()
                && (authentication.getAuthorities().stream().anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()))
                    || accessControl.ownsCompany(companyId, authentication.getName()));
        return ApiResponse.success(employerService.getProfileById(companyId, privileged));
    }
}