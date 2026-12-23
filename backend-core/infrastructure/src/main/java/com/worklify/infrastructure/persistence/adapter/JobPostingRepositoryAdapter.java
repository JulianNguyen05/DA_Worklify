package com.worklify.infrastructure.persistence.adapter;

import com.worklify.domain.common.DomainPage;
import com.worklify.domain.common.DomainPageable;
import com.worklify.domain.job.model.JobPosting;
import com.worklify.domain.job.model.JobSearchFilter;
import com.worklify.domain.job.model.JobStatus;
import com.worklify.domain.job.repository.JobPostingRepository;
import com.worklify.infrastructure.persistence.adapter.util.PaginationMapper;
import com.worklify.infrastructure.persistence.entity.JobPostingJpaEntity;
import com.worklify.infrastructure.persistence.mapper.JobPostingEntityMapper;
import com.worklify.infrastructure.persistence.repository.JobPostingJpaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Component
@RequiredArgsConstructor
public class JobPostingRepositoryAdapter implements JobPostingRepository {
    private final JobPostingJpaRepository jpaRepository;
    private final JobPostingEntityMapper mapper;

    @Override
    public JobPosting save(JobPosting jobPosting) {
        return mapper.toDomain(jpaRepository.save(mapper.toEntity(jobPosting)));
    }

    @Override
    public Optional<JobPosting> findById(Long id) {
        return jpaRepository.findById(id).map(mapper::toDomain);
    }

    @Override
    public void lockById(Long id) {
        jpaRepository.lockById(id);
    }

    @Override
    public Optional<Long> findCompanyIdById(Long id) {
        return jpaRepository.findCompanyIdById(id);
    }

    @Override
    public java.util.Map<Long, JobPosting> findAllByIds(java.util.Collection<Long> ids) {
        if (ids == null || ids.isEmpty()) return java.util.Map.of();
        java.util.Map<Long, JobPosting> out = new java.util.HashMap<>();
        jpaRepository.findAllById(new java.util.HashSet<>(ids)).forEach(e -> {
            JobPosting d = mapper.toDomain(e);
            out.put(d.getId(), d);
        });
        return out;
    }

    @Override
    public DomainPage<JobPosting> findByCompanyId(Long companyId, DomainPageable pageable) {
        Page<JobPostingJpaEntity> page = jpaRepository.findByCompanyIdOrderByCreatedAtDescIdDesc(companyId, PaginationMapper.toSpringPageable(pageable));
        return PaginationMapper.toDomainPage(page, mapper::toDomain);
    }

    @Override
    public DomainPage<JobPosting> searchOpenJobs(JobSearchFilter filter, LocalDateTime now, DomainPageable pageable) {
        Page<JobPostingJpaEntity> page = jpaRepository.searchOpenJobs(
                LikePatterns.contains(filter.keyword()), LikePatterns.contains(filter.location()), filter.workType(),
                filter.industry(), filter.salaryMin(), filter.salaryMax(),
                JobStatus.ACTIVE, now, PaginationMapper.toSpringPageable(pageable));
        return PaginationMapper.toDomainPage(page, mapper::toDomain);
    }

    @Override
    public long countByStatus(JobStatus status) {
        return jpaRepository.countByStatus(status);
    }

    @Override
    public long countActiveExpired(LocalDateTime now) {
        return jpaRepository.countActiveExpired(now);
    }

    @Override
    public long countPublicOpen(LocalDateTime now) {
        return jpaRepository.countPublicOpen(now);
    }

    @Override
    public List<JobPosting> findByStatus(JobStatus status) {
        return jpaRepository.findByStatus(status).stream()
                .map(mapper::toDomain)
                .collect(Collectors.toList());
    }

    @Override
    public DomainPage<JobPosting> findByStatus(JobStatus status, DomainPageable pageable) {
        return PaginationMapper.toDomainPage(
                jpaRepository.findByStatusOrderByCreatedAtDescIdDesc(status, PaginationMapper.toSpringPageable(pageable)),
                mapper::toDomain);
    }

    @Override
    public DomainPage<JobPosting> findOpenJobsByCompany(Long companyId, LocalDateTime now, DomainPageable pageable) {
        Page<JobPostingJpaEntity> page = jpaRepository.findOpenByCompany(
                companyId, JobStatus.ACTIVE, now, PaginationMapper.toSpringPageable(pageable));
        return PaginationMapper.toDomainPage(page, mapper::toDomain);
    }

    @Override
    public long countOpenJobsByCompany(Long companyId, LocalDateTime now) {
        return jpaRepository.countOpenByCompany(companyId, JobStatus.ACTIVE, now);
    }

    @Override
    public java.util.Map<Long, Long> countOpenJobsByCompanies(java.util.Collection<Long> companyIds, LocalDateTime now) {
        java.util.Map<Long, Long> counts = new java.util.HashMap<>();
        if (companyIds == null || companyIds.isEmpty()) {
            return counts;
        }
        for (Object[] row : jpaRepository.countOpenGroupByCompany(companyIds, JobStatus.ACTIVE, now)) {
            counts.put((Long) row[0], ((Number) row[1]).longValue());
        }
        return counts;
    }

    @Override
    public long countLiveJobsByCompany(Long companyId, LocalDateTime now) {
        return jpaRepository.countLiveByCompany(companyId, JobStatus.PENDING, JobStatus.ACTIVE, now);
    }

    @Override
    public long countByCompanyId(Long companyId) {
        return jpaRepository.countByCompanyId(companyId);
    }

    @Override
    public java.util.List<java.time.LocalDateTime> findCreatedAtSince(java.time.LocalDateTime since) {
        return jpaRepository.findCreatedAtSince(since);
    }
}
