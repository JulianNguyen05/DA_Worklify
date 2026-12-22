package com.worklify.infrastructure.persistence.adapter;

import com.worklify.domain.application.model.Application;
import com.worklify.domain.application.model.ApplicationStatus;
import com.worklify.domain.application.repository.ApplicationRepository;
import com.worklify.domain.common.DomainPage;
import com.worklify.domain.common.DomainPageable;
import com.worklify.infrastructure.persistence.adapter.util.PaginationMapper;
import com.worklify.infrastructure.persistence.entity.ApplicationJpaEntity;
import com.worklify.infrastructure.persistence.mapper.ApplicationEntityMapper;
import com.worklify.infrastructure.persistence.repository.ApplicationJpaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.stereotype.Component;
import java.util.Optional;

@Component
@RequiredArgsConstructor
public class ApplicationRepositoryAdapter implements ApplicationRepository {
    private final ApplicationJpaRepository jpaRepository;
    private final ApplicationEntityMapper mapper;

    @Override
    public Application save(Application application) {
        return mapper.toDomain(jpaRepository.save(mapper.toEntity(application)));
    }

    @Override
    public Optional<Application> findById(Long id) {
        return jpaRepository.findById(id).map(mapper::toDomain);
    }

    @Override
    public DomainPage<Application> findByJobId(Long jobId, DomainPageable pageable) {
        Page<ApplicationJpaEntity> page = jpaRepository.findByJobIdAndStatusNotOrderByAppliedAtDescIdDesc(
                jobId, ApplicationStatus.WITHDRAWN, PaginationMapper.toSpringPageable(pageable));
        return PaginationMapper.toDomainPage(page, mapper::toDomain);
    }

    @Override
    public DomainPage<Application> findByCandidateId(Long candidateId, DomainPageable pageable) {
        Page<ApplicationJpaEntity> page = jpaRepository.findByCandidateIdOrderByAppliedAtDescIdDesc(candidateId, PaginationMapper.toSpringPageable(pageable));
        return PaginationMapper.toDomainPage(page, mapper::toDomain);
    }

    /**
     * Trước đây hardcode trả về false. Nay delegate sang JPA repository thực sự.
     */
    @Override
    public Optional<Application> findLatestByCandidateIdAndJobId(Long candidateId, Long jobId) {
        return jpaRepository.findFirstByJobIdAndCandidateIdOrderByAttemptNoDescIdDesc(jobId, candidateId).map(mapper::toDomain);
    }

    @Override
    public int countByCandidateIdAndJobId(Long candidateId, Long jobId) {
        return jpaRepository.countByJobIdAndCandidateId(jobId, candidateId);
    }

    @Override
    @org.springframework.transaction.annotation.Transactional
    public boolean withdrawIfPending(Long applicationId, java.time.LocalDateTime now) {
        return jpaRepository.withdrawIfPending(applicationId, now) == 1;
    }

    @Override
    public boolean existsByCandidateIdAndCompanyId(Long candidateId, Long companyId) {
        return jpaRepository.existsByCandidateIdAndCompanyId(candidateId, companyId);
    }

    @Override
    public long countAll() {
        return jpaRepository.countByStatusNot(ApplicationStatus.WITHDRAWN);
    }

    @Override
    public long countByStatus(ApplicationStatus status) {
        return jpaRepository.countByStatus(status);
    }


    @Override
    public java.util.List<Application> findByCvId(Long cvId) {
        return jpaRepository.findByCvId(cvId).stream().map(mapper::toDomain).toList();
    }

    @Override
    public void detachCv(Long cvId) {
        jpaRepository.detachCv(cvId);
    }

    @Override
    public boolean updateStatusIfCurrent(Application application, ApplicationStatus expected) {
        return jpaRepository.updateStatusIfCurrent(application.getId(), expected, application.getStatus(),
                application.getStatusNote(), application.getStatusUpdatedAt()) == 1;
    }

    @Override
    public java.util.Map<ApplicationStatus, Long> countByCompanyIdGroupByStatus(Long companyId) {
        java.util.Map<ApplicationStatus, Long> counts = new java.util.EnumMap<>(ApplicationStatus.class);
        for (Object[] row : jpaRepository.countByCompanyIdGroupByStatus(companyId)) {
            counts.put((ApplicationStatus) row[0], ((Number) row[1]).longValue());
        }
        return counts;
    }

    @Override
    public java.util.Map<Long, Long> countByJobIds(java.util.Collection<Long> jobIds) {
        java.util.Map<Long, Long> counts = new java.util.HashMap<>();
        if (jobIds == null || jobIds.isEmpty()) {
            return counts;
        }
        for (Object[] row : jpaRepository.countByJobIds(jobIds)) {
            counts.put(((Number) row[0]).longValue(), ((Number) row[1]).longValue());
        }
        return counts;
    }

    @Override
    public DomainPage<Application> findByCompanyId(Long companyId, DomainPageable pageable) {
        Page<ApplicationJpaEntity> page = jpaRepository.findByCompanyId(companyId, PaginationMapper.toSpringPageable(pageable));
        return PaginationMapper.toDomainPage(page, mapper::toDomain);
    }

    @Override
    public java.util.List<java.time.LocalDateTime> findAppliedAtSince(java.time.LocalDateTime since) {
        return jpaRepository.findAppliedAtSince(since);
    }
}