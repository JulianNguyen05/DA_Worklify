package com.worklify.domain.employer.model;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

import java.util.Objects;

@Getter
@Builder
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class CompanyProfile {
    private Long id;
    private Long userId;
    private String companyName;
    private String logoUrl;
    private String website;
    private String description;
    private VerificationStatus verificationStatus;
    // Lý do admin từ chối lần gần nhất (hiện cho nhà tuyển dụng); xoá khi được duyệt
    private String rejectionReason;
    // Thông tin chung (không bắt buộc), xem CompanyDetails
    private String industry;
    private String companySize;
    private Integer foundedYear;
    private String address;

    public static CompanyProfile createInitial(Long userId, String companyName, String website, String description) {
        if (userId == null || companyName == null || companyName.trim().isEmpty()) {
            throw new IllegalArgumentException("Thiếu thông tin bắt buộc để tạo hồ sơ công ty.");
        }
        return CompanyProfile.builder()
                .userId(userId)
                .companyName(companyName)
                .website(website)
                .description(description)
                .verificationStatus(VerificationStatus.PENDING)
                .build();
    }

    // Business Behavior: Admin duyệt công ty (chỉ hồ sơ đang chờ duyệt)
    public void approve() {
        requirePending();
        this.verificationStatus = VerificationStatus.APPROVED;
        this.rejectionReason = null;
    }

    // Business Behavior: Admin từ chối công ty, bắt buộc có lý do để nhà tuyển dụng biết cần sửa gì
    public void reject(String reason) {
        requirePending();
        if (reason == null || reason.isBlank()) {
            throw new IllegalArgumentException("Vui lòng nhập lý do từ chối.");
        }
        this.verificationStatus = VerificationStatus.REJECTED;
        this.rejectionReason = reason.trim();
    }

    /** Chỉ công ty đã được duyệt mới được đăng tin và hiện ở danh sách công khai. */
    public boolean isApproved() {
        return this.verificationStatus == VerificationStatus.APPROVED;
    }

    private void requirePending() {
        if (this.verificationStatus != VerificationStatus.PENDING) {
            throw new IllegalStateException("Chỉ có thể duyệt hoặc từ chối hồ sơ đang chờ duyệt.");
        }
    }

    // Business Behavior: Cập nhật thông tin, tự động đưa về PENDING để kiểm duyệt lại
    public void reviseProfile(String newCompanyName, String newWebsite, String newDescription) {
        reviseProfile(newCompanyName, newWebsite, newDescription, details());
    }

    public void reviseProfile(String newCompanyName, String newWebsite, String newDescription, CompanyDetails newDetails) {
        CompanyDetails details = newDetails != null ? newDetails : CompanyDetails.EMPTY;
        boolean requiresReverification = !Objects.equals(this.companyName, newCompanyName) ||
                !Objects.equals(this.website, newWebsite) ||
                !Objects.equals(this.description, newDescription) ||
                !Objects.equals(details(), details);

        this.companyName = newCompanyName;
        this.website = newWebsite;
        this.description = newDescription;
        this.industry = details.industry();
        this.companySize = details.companySize();
        this.foundedYear = details.foundedYear();
        this.address = details.address();

        if (requiresReverification) {
            this.verificationStatus = VerificationStatus.PENDING;
        }
    }

    public CompanyDetails details() {
        return new CompanyDetails(industry, companySize, foundedYear, address);
    }

    // Business Behavior: Cập nhật logo, tự động đưa về PENDING để kiểm duyệt lại
    public void updateLogo(String newLogoUrl) {
        if (newLogoUrl == null || newLogoUrl.trim().isEmpty()) {
            throw new IllegalArgumentException("URL Logo không hợp lệ.");
        }
        boolean requiresReverification = !Objects.equals(this.logoUrl, newLogoUrl);
        this.logoUrl = newLogoUrl;

        if (requiresReverification) {
            this.verificationStatus = VerificationStatus.PENDING;
        }
    }
}