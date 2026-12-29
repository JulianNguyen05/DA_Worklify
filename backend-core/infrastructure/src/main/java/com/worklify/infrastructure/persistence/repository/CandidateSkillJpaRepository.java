package com.worklify.infrastructure.persistence.repository;

import com.worklify.infrastructure.persistence.entity.CandidateSkillJpaEntity;
import com.worklify.infrastructure.persistence.entity.CandidateSkillId;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CandidateSkillJpaRepository extends JpaRepository<CandidateSkillJpaEntity, CandidateSkillId> {
    List<CandidateSkillJpaEntity> findByCandidateId(Long candidateId);

    @Query("SELECT cs.candidateId, r.name FROM CandidateSkillJpaEntity cs, ReferenceValueJpaEntity r " +
            "WHERE r.id = cs.skillId AND cs.candidateId IN :candidateIds ORDER BY cs.candidateId, cs.displayOrder")
    List<Object[]> findSkillNamesByCandidateIds(@Param("candidateIds") java.util.Collection<Long> candidateIds);
    Optional<CandidateSkillJpaEntity> findByCandidateIdAndSkillId(Long candidateId, Long skillId);
    void deleteByCandidateIdAndSkillId(Long candidateId, Long skillId);
    void deleteByCandidateId(Long candidateId);
    boolean existsBySkillId(Long skillId);
    long countBySkillId(Long skillId);

    @Query("SELECT cs.skillId, COUNT(cs) FROM CandidateSkillJpaEntity cs GROUP BY cs.skillId")
    List<Object[]> countAllBySkill();
    List<CandidateSkillJpaEntity> findBySkillId(Long skillId);
}