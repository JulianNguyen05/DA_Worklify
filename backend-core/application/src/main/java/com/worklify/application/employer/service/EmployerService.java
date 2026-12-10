package com.worklify.application.employer.service;
import com.worklify.application.common.dto.PageResponse;
import com.worklify.application.employer.dto.CompanyProfileRequest;
import com.worklify.application.employer.dto.CompanyProfileResponse;
import com.worklify.domain.common.DomainPageable;
import org.springframework.web.multipart.MultipartFile;

public interface EmployerService {
    CompanyProfileResponse createProfile(Long userId, CompanyProfileRequest request);
    CompanyProfileResponse updateProfile(Long userId, CompanyProfileRequest request);
    CompanyProfileResponse getProfileByUserId(Long userId);
    CompanyProfileResponse uploadLogo(Long userId, MultipartFile file);
    /** Công ty đã duyệt, lọc theo tên (keyword có thể null); currentUserId = null khi chưa đăng nhập. */
    PageResponse<CompanyProfileResponse> getAllProfiles(String keyword, DomainPageable pageable, Long currentUserId);
    void toggleLikeCompany(Long currentUserId, Long companyId);
    /** Trang công khai; công ty chưa được duyệt chỉ chủ doanh nghiệp/admin xem được (includeUnapproved = true), người khác nhận 404. */
    CompanyProfileResponse getProfileById(Long companyId, boolean includeUnapproved);
}