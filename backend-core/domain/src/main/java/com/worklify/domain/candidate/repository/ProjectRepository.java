package com.worklify.domain.candidate.repository;

import com.worklify.domain.candidate.model.Project;

import java.util.List;
import java.util.Optional;

public interface ProjectRepository {
    Project save(Project education);
    Optional<Project> findById(Long id);
    List<Project> findByCandidateId(Long candidateId);
    /** Của nhiều hồ sơ một lần (tránh N+1 khi xếp hạng nhiều đơn). */
    List<Project> findByCandidateIds(java.util.Collection<Long> candidateIds);
    void deleteById(Long id);
    void deleteByCandidateId(Long candidateId);
}
