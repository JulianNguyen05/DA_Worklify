package com.worklify.domain.candidate.repository;

import com.worklify.domain.candidate.model.Education;
import java.util.List;
import java.util.Optional;

public interface EducationRepository {
    Education save(Education education);
    Optional<Education> findById(Long id);
    List<Education> findByCandidateId(Long candidateId);
    /** Của nhiều hồ sơ một lần (tránh N+1 khi xếp hạng nhiều đơn). */
    List<Education> findByCandidateIds(java.util.Collection<Long> candidateIds);
    void deleteById(Long id);
    void deleteByCandidateId(Long candidateId);
}