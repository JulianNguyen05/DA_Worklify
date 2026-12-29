package com.worklify.infrastructure.persistence.repository;

import com.worklify.infrastructure.persistence.entity.LanguageJpaEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface LanguageJpaRepository extends JpaRepository<LanguageJpaEntity, Long> {
    List<LanguageJpaEntity> findByCandidateId(Long candidateId);
    List<LanguageJpaEntity> findByCandidateIdIn(java.util.Collection<Long> candidateIds);
    void deleteByCandidateId(Long candidateId);
    boolean existsByLanguageId(Long languageId);
    long countByLanguageId(Long languageId);

    @org.springframework.data.jpa.repository.Query("SELECT l.languageId, COUNT(l) FROM LanguageJpaEntity l GROUP BY l.languageId")
    java.util.List<Object[]> countAllByLanguage();
}