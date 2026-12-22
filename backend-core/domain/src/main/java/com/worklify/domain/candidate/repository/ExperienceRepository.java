package com.worklify.domain.candidate.repository;

import com.worklify.domain.candidate.model.Experience;

import java.util.List;
import java.util.Optional;

public interface ExperienceRepository {
    Experience save(Experience education);
    Optional<Experience> findById(Long id);
    List<Experience> findByCandidateId(Long candidateId);
    /** Của nhiều hồ sơ một lần (tránh N+1 khi xếp hạng nhiều đơn). */
    List<Experience> findByCandidateIds(java.util.Collection<Long> candidateIds);
    void deleteById(Long id);
    void deleteByCandidateId(Long candidateId);
}