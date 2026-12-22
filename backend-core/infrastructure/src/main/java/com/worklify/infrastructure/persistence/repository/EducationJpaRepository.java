package com.worklify.infrastructure.persistence.repository;

import com.worklify.infrastructure.persistence.entity.EducationJpaEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface EducationJpaRepository extends JpaRepository<EducationJpaEntity, Long> {
    List<EducationJpaEntity> findByCandidateId(Long candidateId);
    List<EducationJpaEntity> findByCandidateIdIn(java.util.Collection<Long> candidateIds);
    void deleteByCandidateId(Long candidateId);
}