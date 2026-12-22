package com.worklify.infrastructure.persistence.repository;

import com.worklify.infrastructure.persistence.entity.SavedJobJpaEntity;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface SavedJobJpaRepository extends JpaRepository<SavedJobJpaEntity, Long> {
    Optional<SavedJobJpaEntity> findByCandidateIdAndJobId(Long candidateId, Long jobId);
    Page<SavedJobJpaEntity> findByCandidateIdOrderBySavedAtDescIdDesc(Long candidateId, Pageable pageable);

    /** Lưu tin, đã lưu rồi thì bỏ qua (unique key candidate_id + job_id): hai request cùng lúc không thành lỗi 409. */
    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query(value = "INSERT IGNORE INTO saved_jobs (candidate_id, job_id, saved_at) "
            + "VALUES (:candidateId, :jobId, :now)", nativeQuery = true)
    int insertIgnore(@org.springframework.data.repository.query.Param("candidateId") Long candidateId,
                     @org.springframework.data.repository.query.Param("jobId") Long jobId,
                     @org.springframework.data.repository.query.Param("now") java.time.LocalDateTime now);

    @org.springframework.data.jpa.repository.Query("SELECT s.jobId FROM SavedJobJpaEntity s WHERE s.candidateId = :candidateId")
    java.util.List<Long> findJobIdsByCandidateId(@org.springframework.data.repository.query.Param("candidateId") Long candidateId);
}