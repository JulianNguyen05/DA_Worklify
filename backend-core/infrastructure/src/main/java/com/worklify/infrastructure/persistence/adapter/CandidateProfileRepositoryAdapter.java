package com.worklify.infrastructure.persistence.adapter;

import com.worklify.domain.candidate.model.CandidateProfile;
import com.worklify.domain.candidate.repository.CandidateProfileRepository;
import com.worklify.domain.common.DomainPage;
import com.worklify.domain.common.DomainPageable;
import com.worklify.infrastructure.persistence.adapter.util.PaginationMapper;
import com.worklify.infrastructure.persistence.entity.CandidateProfileJpaEntity;
import com.worklify.infrastructure.persistence.mapper.CandidateEntityMapper;
import com.worklify.infrastructure.persistence.repository.CandidateProfileJpaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.stereotype.Component;
import java.util.Optional;

@Component
@RequiredArgsConstructor
public class CandidateProfileRepositoryAdapter implements CandidateProfileRepository {
    private final CandidateProfileJpaRepository jpaRepository;
    private final CandidateEntityMapper mapper;

    @Override
    public CandidateProfile save(CandidateProfile profile) {
        return mapper.toDomain(jpaRepository.save(mapper.toEntity(profile)));
    }

    @Override
    public java.util.Map<Long, String> findFullNamesByUserIds(java.util.Collection<Long> userIds) {
        if (userIds == null || userIds.isEmpty()) return java.util.Map.of();
        java.util.Map<Long, String> out = new java.util.HashMap<>();
        for (Object[] row : jpaRepository.findFullNamesByUserIds(userIds)) out.put((Long) row[0], (String) row[1]);
        return out;
    }

    @Override
    public Optional<CandidateProfile> findByUserId(Long userId) {
        // Đổi từ jpaRepository.findByUserId(...) thành:
        return jpaRepository.findFirstByUserId(userId)
                .map(mapper::toDomain);
    }

    /**
     * [ĐÃ SỬA] Trước đây hardcode trả về Optional.empty(). Nay delegate sang JPA repository thực sự.
     */
    @Override
    public Optional<CandidateProfile> findById(Long id) {
        return jpaRepository.findById(id).map(mapper::toDomain);
    }

    @Override
    public java.util.Map<Long, CandidateProfile> findAllByUserIds(java.util.Collection<Long> ids) {
        if (ids == null || ids.isEmpty()) return java.util.Map.of();
        java.util.Map<Long, CandidateProfile> out = new java.util.HashMap<>();
        jpaRepository.findByUserIdIn(new java.util.HashSet<>(ids)).forEach(e -> {
            CandidateProfile d = mapper.toDomain(e);
            out.put(d.getUserId(), d);
        });
        return out;
    }

    @Override
    public DomainPage<CandidateProfile> searchCandidates(String keyword, DomainPageable pageable) {
        Page<CandidateProfileJpaEntity> page = jpaRepository.searchCandidates(
                LikePatterns.contains(keyword),
                PaginationMapper.toSpringPageable(pageable)
        );
        return PaginationMapper.toDomainPage(page, mapper::toDomain);
    }
}