package com.worklify.domain.candidate.repository;
import com.worklify.domain.candidate.model.CandidateProfile;
import com.worklify.domain.common.DomainPage;
import com.worklify.domain.common.DomainPageable;

import java.util.Optional;
public interface CandidateProfileRepository {
    CandidateProfile save(CandidateProfile profile);
    Optional<CandidateProfile> findByUserId(Long userId);

    /** userId → họ tên, một truy vấn cho cả danh sách (không nạp cả hồ sơ). */
    java.util.Map<Long, String> findFullNamesByUserIds(java.util.Collection<Long> userIds);
    /** Hồ sơ ứng viên, khoá là userId. Danh sách rỗng → map rỗng, không truy vấn. */
    java.util.Map<Long, CandidateProfile> findAllByUserIds(java.util.Collection<Long> ids);
    Optional<CandidateProfile> findById(Long id);
    DomainPage<CandidateProfile> searchCandidates(String keyword, DomainPageable pageable);
}