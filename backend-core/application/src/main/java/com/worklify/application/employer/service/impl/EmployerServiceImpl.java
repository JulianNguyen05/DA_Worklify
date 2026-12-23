// ============================================================
// File: \backend-core\application\src\main\java\com\smartmatch\application\employer\service\impl\EmployerServiceImpl.java
// ============================================================

package com.worklify.application.employer.service.impl;

import com.worklify.application.common.dto.PageResponse;
import com.worklify.application.common.exception.ResourceNotFoundException;
import com.worklify.application.common.port.FileStoragePort;
import com.worklify.application.common.upload.UploadedFiles;
import com.worklify.application.employer.dto.CompanyProfileRequest;
import com.worklify.application.employer.dto.CompanyProfileResponse;
import com.worklify.application.employer.service.EmployerService;
import com.worklify.domain.auth.repository.UserRepository;
import com.worklify.domain.common.DomainPage;
import com.worklify.domain.common.DomainPageable;
import com.worklify.domain.employer.model.CompanyDetails;
import com.worklify.domain.employer.model.CompanyProfile;
import com.worklify.domain.employer.model.VerificationStatus;
import com.worklify.domain.employer.repository.CompanyLikeRepository;
import com.worklify.domain.employer.repository.CompanyProfileRepository;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class EmployerServiceImpl implements EmployerService {

    private final UserRepository userRepository;
    private final CompanyProfileRepository companyProfileRepository;
    private final FileStoragePort fileStoragePort;
    private final CompanyLikeRepository companyLikeRepository;
    private final com.worklify.domain.job.repository.JobPostingRepository jobPostingRepository;

    @Override
    public CompanyProfileResponse createProfile(Long userId, CompanyProfileRequest request) {
        if (userRepository.findById(userId).isEmpty()) {
            throw new ResourceNotFoundException("Tài khoản nhà tuyển dụng không tồn tại.");
        }
        if (companyProfileRepository.findByUserId(userId).isPresent()) {
            throw new IllegalArgumentException("Nhà tuyển dụng này đã có hồ sơ công ty.");
        }

        CompanyProfile profile = CompanyProfile.createInitial(
                userId, request.getCompanyName(), request.getWebsite(), request.getDescription()
        );
        profile.reviseProfile(request.getCompanyName(), request.getWebsite(), request.getDescription(), detailsOf(request));
        return mapToResponse(companyProfileRepository.save(profile), null);
    }

    @Override
    public CompanyProfileResponse updateProfile(Long userId, CompanyProfileRequest request) {
        companyProfileRepository.lockByUserId(userId); // admin duyệt cùng lúc không ghi đè nội dung vừa sửa
        CompanyProfile profile = companyProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thông tin doanh nghiệp."));

        profile.reviseProfile(request.getCompanyName(), request.getWebsite(), request.getDescription(), detailsOf(request));
        return mapToResponse(companyProfileRepository.save(profile), null);
    }

    private static CompanyDetails detailsOf(CompanyProfileRequest request) {
        return new CompanyDetails(request.getIndustry(), request.getCompanySize(), request.getFoundedYear(), request.getAddress());
    }

    @Override
    @Transactional(readOnly = true)
    public CompanyProfileResponse getProfileByUserId(Long userId) {
        return mapToResponse(
                companyProfileRepository.findByUserId(userId)
                        .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thông tin doanh nghiệp.")),
                null
        );
    }

    @Override
    public CompanyProfileResponse uploadLogo(Long userId, MultipartFile file) {
        companyProfileRepository.lockByUserId(userId);
        CompanyProfile profile = companyProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new IllegalArgumentException("Vui lòng tạo thông tin doanh nghiệp trước khi tải logo."));

        String extension = UploadedFiles.requireImage(file);
        String oldLogo = profile.getLogoUrl();
        String savedPath = fileStoragePort.storeFile(
                file, "companies/logos", String.valueOf(userId), UploadedFiles.randomName(extension));
        profile.updateLogo("/uploads/" + savedPath);

        CompanyProfileResponse response = mapToResponse(companyProfileRepository.save(profile), null);
        UploadedFiles.deleteAfterCommit(fileStoragePort, oldLogo);
        return response;
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<CompanyProfileResponse> getAllProfiles(String keyword, DomainPageable pageable, Long currentUserId) {
        // Dùng DomainPage — không import Spring Page ở tầng Application
        // Danh sách công khai chỉ gồm công ty đã được admin duyệt
        DomainPage<CompanyProfile> page = companyProfileRepository.searchByStatus(VerificationStatus.APPROVED, keyword, pageable);

        // Lượt thích, "đã thích" và số tin đang mở của cả trang: 3 truy vấn thay vì 3 truy vấn cho mỗi công ty
        List<Long> ids = page.getContent().stream().map(CompanyProfile::getId).toList();
        java.util.Map<Long, Integer> likes = companyLikeRepository.countLikesByCompanies(ids);
        java.util.Set<Long> liked = currentUserId != null
                ? companyLikeRepository.findLikedCompanyIds(currentUserId, ids) : java.util.Set.of();
        java.util.Map<Long, Long> openJobs = jobPostingRepository.countOpenJobsByCompanies(ids, java.time.LocalDateTime.now());

        return PageResponse.<CompanyProfileResponse>builder()
                .content(page.getContent().stream()
                        .map(p -> mapToResponse(p, likes.getOrDefault(p.getId(), 0), liked.contains(p.getId()),
                                openJobs.getOrDefault(p.getId(), 0L)))
                        .collect(Collectors.toList()))
                .totalElements(page.getTotalElements())
                .totalPages(page.getTotalPages())
                .pageNumber(page.getPageNumber())
                .pageSize(page.getPageSize())
                .build();
    }

    @Override
    public void toggleLikeCompany(Long userId, Long companyId) {
        if (companyLikeRepository.isLikedByUser(userId, companyId)) {
            // Bỏ thích luôn được, kể cả khi công ty đã bị ẩn
            companyLikeRepository.removeLike(userId, companyId);
            return;
        }
        // Chỉ thích được công ty đang hiện công khai; id không tồn tại / chưa duyệt / bị ẩn → 404 như trang công ty
        CompanyProfile company = companyProfileRepository.findById(companyId).orElse(null);
        if (company == null || company.getVerificationStatus() != VerificationStatus.APPROVED
                || companyProfileRepository.isHiddenFromPublic(companyId)) {
            throw new ResourceNotFoundException("Không tìm thấy thông tin doanh nghiệp.");
        }
        companyLikeRepository.addLike(userId, companyId); // INSERT IGNORE: bấm hai lần cùng lúc không lỗi
    }

    // ====================================================
    // PRIVATE HELPERS
    // ====================================================

    private CompanyProfileResponse mapToResponse(CompanyProfile profile, Long currentUserId) {
        int likeCount = companyLikeRepository.countLikesByCompany(profile.getId());
        boolean isLiked = currentUserId != null
                && companyLikeRepository.isLikedByUser(currentUserId, profile.getId());
        long activeJobs = jobPostingRepository.countOpenJobsByCompany(profile.getId(), java.time.LocalDateTime.now());
        return mapToResponse(profile, likeCount, isLiked, activeJobs);
    }

    private CompanyProfileResponse mapToResponse(CompanyProfile profile, int likeCount, boolean isLiked, long activeJobs) {
        return CompanyProfileResponse.builder()
                .id(profile.getId())
                .userId(profile.getUserId())
                .companyName(profile.getCompanyName())
                .logoUrl(profile.getLogoUrl())
                .website(profile.getWebsite())
                .description(profile.getDescription())
                .verificationStatus(profile.getVerificationStatus())
                .rejectionReason(profile.getRejectionReason())
                .industry(profile.getIndustry())
                .companySize(profile.getCompanySize())
                .foundedYear(profile.getFoundedYear())
                .address(profile.getAddress())
                .likeCount(likeCount)
                .isLiked(isLiked)
                .activeJobsCount((int) activeJobs)
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public CompanyProfileResponse getProfileById(Long companyId, boolean includeUnapproved) {
        CompanyProfile profile = companyProfileRepository.findById(companyId)
                .filter(p -> includeUnapproved || (p.isApproved() && !companyProfileRepository.isOwnerBanned(p.getId())))
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thông tin doanh nghiệp."));
        CompanyProfileResponse response = mapToResponse(profile, null);
        // Trang công khai: lý do từ chối chỉ dành cho chủ doanh nghiệp
        response.setRejectionReason(null);
        return response;
    }
}