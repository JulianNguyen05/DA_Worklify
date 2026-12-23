package com.worklify.application.admin.service;

import com.worklify.application.admin.dto.AdminJobResponse;
import com.worklify.application.admin.dto.DashboardStatsResponse;
import com.worklify.application.admin.dto.ReferenceValueAdminResponse;
import com.worklify.application.admin.dto.SystemLogResponse;
import com.worklify.application.auth.dto.UserResponse;
import com.worklify.application.common.dto.PageResponse;
import com.worklify.application.employer.dto.CompanyProfileResponse;
import com.worklify.application.referencedata.dto.SuggestionResponse;
import com.worklify.domain.common.DomainPageable;
import com.worklify.domain.employer.model.VerificationStatus;
import com.worklify.domain.job.model.JobStatus;
import com.worklify.domain.referencedata.model.SuggestionStatus;

import java.util.List;

/**
 * Nghiệp vụ quản trị. Các thao tác thay đổi dữ liệu nhận {@code adminId} là người đang đăng nhập
 * để ghi vào nhật ký hệ thống và vào người duyệt đề xuất.
 */
public interface AdminService {
    DashboardStatsResponse getDashboardStats();

    void moderateJob(Long adminId, Long jobId, boolean approve, String reason, String contentVersion);
    PageResponse<AdminJobResponse> getJobsByStatus(JobStatus status, DomainPageable pageable);

    PageResponse<SuggestionResponse> getSuggestions(SuggestionStatus status, DomainPageable pageable);
    SuggestionResponse approveSuggestion(Long adminId, Long suggestionId);
    /** Từ chối đề xuất. Với kỹ năng ứng viên đã tự thêm: gộp vào replaceWithId (nếu có) rồi xoá giá trị khỏi danh mục. */
    SuggestionResponse rejectSuggestion(Long adminId, Long suggestionId, String reviewNote, Long replaceWithId);

    List<ReferenceValueAdminResponse> getReferenceValues(String type, String keyword);
    ReferenceValueAdminResponse createReferenceValue(Long adminId, String type, String name);
    ReferenceValueAdminResponse renameReferenceValue(Long adminId, Long id, String name);
    void deleteReferenceValue(Long adminId, Long id);

    PageResponse<SystemLogResponse> getSystemLogs(DomainPageable pageable);
    PageResponse<UserResponse> getAllUsers(String keyword, com.worklify.domain.auth.model.Role role, DomainPageable pageable);

    void banUser(Long adminId, Long userId);
    void unbanUser(Long adminId, Long userId);

    PageResponse<CompanyProfileResponse> getCompaniesByStatus(VerificationStatus status, DomainPageable pageable);
    void moderateCompany(Long adminId, Long companyId, boolean approve, String reason, String contentVersion);
}
