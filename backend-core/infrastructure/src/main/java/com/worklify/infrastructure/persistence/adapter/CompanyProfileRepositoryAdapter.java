package com.worklify.infrastructure.persistence.adapter;

import com.worklify.domain.candidate.model.CandidateProfile;
import com.worklify.domain.common.DomainPage;
import com.worklify.domain.common.DomainPageable;
import com.worklify.domain.employer.model.CompanyProfile;
import com.worklify.domain.employer.model.VerificationStatus;
import com.worklify.domain.employer.repository.CompanyProfileRepository;
import com.worklify.infrastructure.persistence.adapter.util.PaginationMapper;
import com.worklify.infrastructure.persistence.mapper.CompanyProfileEntityMapper;
import com.worklify.infrastructure.persistence.repository.CompanyProfileJpaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

/**
 * Loại bỏ phương thức findAll(Pageable) dùng Spring Page trực tiếp.
 * Toàn bộ phân trang đi qua DomainPageable/DomainPage để giữ sạch ranh giới kiến trúc.
 * Domain Repository interface không được phép khai báo kiểu Spring Data.
 */
@Component
@RequiredArgsConstructor
public class CompanyProfileRepositoryAdapter implements CompanyProfileRepository {
    private final CompanyProfileJpaRepository jpaRepository;
    private final CompanyProfileEntityMapper mapper;

    @Override
    public void lockByUserId(Long userId) {
        jpaRepository.lockByUserId(userId);
    }

    @Override
    public void lockById(Long companyId) {
        jpaRepository.lockById(companyId);
    }

    @Override
    public CompanyProfile save(CompanyProfile companyProfile) {
        return mapper.toDomain(jpaRepository.save(mapper.toEntity(companyProfile)));
    }

    @Override
    public boolean isOwnerBanned(Long companyId) {
        return companyId != null && jpaRepository.isOwnerBanned(companyId);
    }

    @Override
    public boolean isHiddenFromPublic(Long companyId) {
        return companyId != null && jpaRepository.isHiddenFromPublic(companyId);
    }

    @Override
    public java.util.Set<Long> findHiddenFromPublic(java.util.Collection<Long> ids) {
        return ids.isEmpty() ? java.util.Set.of() : java.util.Set.copyOf(jpaRepository.findHiddenFromPublic(ids));
    }

    @Override
    public java.util.Map<Long, String> findCompanyNamesByUserIds(java.util.Collection<Long> userIds) {
        if (userIds == null || userIds.isEmpty()) return java.util.Map.of();
        java.util.Map<Long, String> out = new java.util.HashMap<>();
        for (Object[] row : jpaRepository.findCompanyNamesByUserIds(userIds)) out.put((Long) row[0], (String) row[1]);
        return out;
    }

    @Override
    public Optional<CompanyProfile> findByUserId(Long userId) {
        // Đổi từ jpaRepository.findByUserId(...) thành:
        return jpaRepository.findFirstByUserId(userId)
                .map(mapper::toDomain);
    }

    @Override
    public Optional<CompanyProfile> findById(Long id) {
        return jpaRepository.findById(id).map(mapper::toDomain);
    }

    @Override
    public java.util.Map<Long, CompanyProfile> findAllByIds(java.util.Collection<Long> ids) {
        if (ids == null || ids.isEmpty()) return java.util.Map.of();
        java.util.Map<Long, CompanyProfile> out = new java.util.HashMap<>();
        jpaRepository.findAllById(new java.util.HashSet<>(ids)).forEach(e -> {
            CompanyProfile d = mapper.toDomain(e);
            out.put(d.getId(), d);
        });
        return out;
    }

    @Override
    public List<CompanyProfile> findByVerificationStatus(VerificationStatus status) {
        return jpaRepository.findByVerificationStatus(status)
                .stream()
                .map(mapper::toDomain)
                .collect(Collectors.toList());
    }

    @Override
    public DomainPage<CompanyProfile> findAll(DomainPageable pageable) {
        return PaginationMapper.toDomainPage(
                jpaRepository.findAll(PaginationMapper.toSpringPageable(pageable)),
                mapper::toDomain
        );
    }

    @Override
    public DomainPage<CompanyProfile> findByVerificationStatus(VerificationStatus status, DomainPageable pageable) {
        return PaginationMapper.toDomainPage(
                jpaRepository.findByVerificationStatus(status, PaginationMapper.toSpringPageable(pageable)),
                mapper::toDomain
        );
    }

    @Override
    public DomainPage<CompanyProfile> searchByStatus(VerificationStatus status, String keyword, DomainPageable pageable) {
        String k = LikePatterns.contains(keyword);
        return PaginationMapper.toDomainPage(
                jpaRepository.searchByStatus(status, k, PaginationMapper.toSpringPageable(pageable)),
                mapper::toDomain
        );
    }

    @Override
    public long countAll() {
        return jpaRepository.count();
    }

    @Override
    public long countByVerificationStatus(VerificationStatus status) {
        return jpaRepository.countByVerificationStatus(status);
    }
}