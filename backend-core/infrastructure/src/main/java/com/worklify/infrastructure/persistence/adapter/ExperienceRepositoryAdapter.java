package com.worklify.infrastructure.persistence.adapter;

import com.worklify.domain.candidate.model.Experience;
import com.worklify.domain.candidate.repository.ExperienceRepository;
import com.worklify.infrastructure.persistence.mapper.CandidateEntityMapper;
import com.worklify.infrastructure.persistence.repository.ExperienceJpaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Component
@RequiredArgsConstructor
public class ExperienceRepositoryAdapter implements ExperienceRepository {
    private final ExperienceJpaRepository jpaRepository;
    private final CandidateEntityMapper mapper;

    @Override
    public Experience save(Experience experience) {
        return mapper.toDomain(jpaRepository.save(mapper.toEntity(experience)));
    }

    @Override
    public Optional<Experience> findById(Long id) {
        return jpaRepository.findById(id).map(mapper::toDomain);
    }

    @Override
    public List<Experience> findByCandidateId(Long candidateId) {
        return jpaRepository.findByCandidateId(candidateId).stream()
                .map(mapper::toDomain)
                .collect(Collectors.toList());
    }

    @Override
    public List<Experience> findByCandidateIds(java.util.Collection<Long> candidateIds) {
        if (candidateIds == null || candidateIds.isEmpty()) {
            return List.of();
        }
        return jpaRepository.findByCandidateIdIn(candidateIds).stream()
                .map(mapper::toDomain)
                .collect(Collectors.toList());
    }

    @Override
    public void deleteById(Long id) {
        jpaRepository.deleteById(id);
    }

    @Override
    public void deleteByCandidateId(Long candidateId) {
        jpaRepository.deleteByCandidateId(candidateId);
    }
}