package com.worklify.domain.employer.repository;

import com.worklify.domain.common.DomainPage;
import com.worklify.domain.common.DomainPageable;
import com.worklify.domain.employer.model.CompanyProfile;
import com.worklify.domain.employer.model.VerificationStatus;

import java.util.List;
import java.util.Optional;

public interface CompanyProfileRepository {
    CompanyProfile save(CompanyProfile companyProfile);
    Optional<CompanyProfile> findByUserId(Long userId);
    /** Khoá dòng công ty tới hết transaction (đếm hạn mức tin đang mở); phải gọi đầu tiên, xem UserRepository.lockById. */
    void lockById(Long companyId);

    /** Như lockById, theo chủ doanh nghiệp (sửa hồ sơ, đổi logo). */
    void lockByUserId(Long userId);

    /** userId → tên công ty, một truy vấn cho cả danh sách. */
    /** Chủ doanh nghiệp đang bị admin khoá (khi đó công ty và tin không hiện công khai, không nhận hồ sơ). */
    boolean isOwnerBanned(Long companyId);
    /**
     * Công ty bị ẩn khỏi trang công khai: hồ sơ bị admin từ chối hoặc chủ bị khoá. Khi đó tin của công ty
     * không hiện công khai và không nhận hồ sơ. Công ty đang chờ duyệt lại vẫn giữ tin đã duyệt.
     */
    boolean isHiddenFromPublic(Long companyId);

    /** Những công ty trong ids đang bị ẩn với người ngoài (cùng luật isHiddenFromPublic), một truy vấn. */
    java.util.Set<Long> findHiddenFromPublic(java.util.Collection<Long> ids);
    java.util.Map<Long, String> findCompanyNamesByUserIds(java.util.Collection<Long> userIds);
    /** Công ty theo id, một truy vấn cho cả trang. Danh sách rỗng → map rỗng, không truy vấn. */
    java.util.Map<Long, CompanyProfile> findAllByIds(java.util.Collection<Long> ids);
    Optional<CompanyProfile> findById(Long id);
    List<CompanyProfile> findByVerificationStatus(VerificationStatus status);
    long countAll();
    long countByVerificationStatus(VerificationStatus status);
    DomainPage<CompanyProfile> findAll(DomainPageable pageable);
    /** Danh sách công khai: chỉ công ty đã được duyệt. */
    DomainPage<CompanyProfile> findByVerificationStatus(VerificationStatus status, DomainPageable pageable);
    /** Công ty theo trạng thái, tên chứa keyword (null = không lọc), mới nhất trước. */
    DomainPage<CompanyProfile> searchByStatus(VerificationStatus status, String keyword, DomainPageable pageable);
}