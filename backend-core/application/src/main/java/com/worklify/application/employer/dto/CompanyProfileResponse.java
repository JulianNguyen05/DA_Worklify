package com.worklify.application.employer.dto;

import com.worklify.domain.employer.model.VerificationStatus;
import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class CompanyProfileResponse {
    private Long id;
    private Long userId;
    private String companyName;
    private String logoUrl;
    private String website;
    private String description;
    private VerificationStatus verificationStatus;
    // Lý do admin từ chối lần gần nhất (null nếu chưa từng bị từ chối hoặc đã được duyệt)
    private String rejectionReason;
    private String industry;
    private String companySize;
    private Integer foundedYear;
    private String address;
    private Integer likeCount;
    private Boolean isLiked;
    private Integer activeJobsCount;
    // Chỉ có ở danh sách kiểm duyệt của admin, gửi lại khi duyệt/từ chối
    private String contentVersion;
}