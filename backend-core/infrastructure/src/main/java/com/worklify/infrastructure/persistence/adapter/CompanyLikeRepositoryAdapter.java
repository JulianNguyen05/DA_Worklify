package com.worklify.infrastructure.persistence.adapter;

import com.worklify.domain.employer.repository.CompanyLikeRepository;
import com.worklify.infrastructure.persistence.entity.CompanyLikeJpaEntity;
import com.worklify.infrastructure.persistence.repository.CompanyLikeJpaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@RequiredArgsConstructor
public class CompanyLikeRepositoryAdapter implements CompanyLikeRepository {

    private final CompanyLikeJpaRepository companyLikeJpaRepository;

    @Override
    public boolean isLikedByUser(Long userId, Long companyId) {
        return companyLikeJpaRepository.existsByUserIdAndCompanyId(userId, companyId);
    }

    @Override
    @Transactional
    public void addLike(Long userId, Long companyId) {
        if (!isLikedByUser(userId, companyId)) {
            CompanyLikeJpaEntity entity = CompanyLikeJpaEntity.builder()
                    .userId(userId)
                    .companyId(companyId)
                    .build();
            companyLikeJpaRepository.save(entity);
        }
    }

    @Override
    @Transactional
    public void removeLike(Long userId, Long companyId) {
        companyLikeJpaRepository.deleteByUserIdAndCompanyId(userId, companyId);
    }

    @Override
    public int countLikesByCompany(Long companyId) {
        return companyLikeJpaRepository.countByCompanyId(companyId);
    }

    @Override
    public java.util.Map<Long, Integer> countLikesByCompanies(java.util.Collection<Long> companyIds) {
        java.util.Map<Long, Integer> counts = new java.util.HashMap<>();
        if (companyIds == null || companyIds.isEmpty()) {
            return counts;
        }
        for (Object[] row : companyLikeJpaRepository.countGroupByCompanyId(companyIds)) {
            counts.put((Long) row[0], ((Number) row[1]).intValue());
        }
        return counts;
    }

    @Override
    public java.util.Set<Long> findLikedCompanyIds(Long userId, java.util.Collection<Long> companyIds) {
        if (userId == null || companyIds == null || companyIds.isEmpty()) {
            return java.util.Set.of();
        }
        return new java.util.HashSet<>(companyLikeJpaRepository.findLikedCompanyIds(userId, companyIds));
    }
}