package com.worklify.infrastructure.persistence.repository;

import com.worklify.domain.application.model.ApplicationStatus;
import com.worklify.infrastructure.persistence.entity.ApplicationJpaEntity;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface ApplicationJpaRepository extends JpaRepository<ApplicationJpaEntity, Long> {
    java.util.Optional<ApplicationJpaEntity> findFirstByJobIdAndCandidateIdOrderByAttemptNoDescIdDesc(Long jobId, Long candidateId);
    int countByJobIdAndCandidateId(Long jobId, Long candidateId);
    /** Đơn vào một tin cho NTD: bỏ đơn ứng viên đã rút. */
    Page<ApplicationJpaEntity> findByJobIdAndStatusNotOrderByAppliedAtDescIdDesc(Long jobId, ApplicationStatus excluded, Pageable pageable);

    @org.springframework.data.jpa.repository.Modifying(clearAutomatically = true, flushAutomatically = true)
    @org.springframework.data.jpa.repository.Query("UPDATE ApplicationJpaEntity a SET a.status = com.worklify.domain.application.model.ApplicationStatus.WITHDRAWN, " +
            "a.withdrawnAt = :now, a.statusUpdatedAt = :now WHERE a.id = :id AND a.status = com.worklify.domain.application.model.ApplicationStatus.PENDING")
    int withdrawIfPending(@org.springframework.data.repository.query.Param("id") Long id,
                          @org.springframework.data.repository.query.Param("now") java.time.LocalDateTime now);
    Page<ApplicationJpaEntity> findByCandidateIdOrderByAppliedAtDescIdDesc(Long candidateId, Pageable pageable);
    long countByStatus(ApplicationStatus status);

    @org.springframework.data.jpa.repository.Query("SELECT a.appliedAt FROM ApplicationJpaEntity a WHERE a.appliedAt >= :since")
    java.util.List<java.time.LocalDateTime> findAppliedAtSince(@org.springframework.data.repository.query.Param("since") java.time.LocalDateTime since);
    java.util.List<ApplicationJpaEntity> findByCvId(Long cvId);

    /** Đổi trạng thái chỉ khi đơn vẫn đang ở trạng thái `expected` (chống hai người đổi cùng lúc). */
    @org.springframework.data.jpa.repository.Modifying(clearAutomatically = true, flushAutomatically = true)
    @org.springframework.data.jpa.repository.Query("UPDATE ApplicationJpaEntity a SET a.status = :next, a.statusNote = :note, " +
            "a.statusUpdatedAt = :updatedAt WHERE a.id = :id AND a.status = :expected")
    int updateStatusIfCurrent(@org.springframework.data.repository.query.Param("id") Long id,
                              @org.springframework.data.repository.query.Param("expected") ApplicationStatus expected,
                              @org.springframework.data.repository.query.Param("next") ApplicationStatus next,
                              @org.springframework.data.repository.query.Param("note") String note,
                              @org.springframework.data.repository.query.Param("updatedAt") java.time.LocalDateTime updatedAt);

    @org.springframework.data.jpa.repository.Modifying(clearAutomatically = true, flushAutomatically = true)
    @org.springframework.data.jpa.repository.Query("UPDATE ApplicationJpaEntity a SET a.cvId = NULL WHERE a.cvId = :cvId")
    int detachCv(@org.springframework.data.repository.query.Param("cvId") Long cvId);

    @org.springframework.data.jpa.repository.Query("SELECT COUNT(a) > 0 FROM ApplicationJpaEntity a, JobPostingJpaEntity j " +
            "WHERE j.id = a.jobId AND j.companyId = :companyId AND a.candidateId = :candidateId AND a.status <> com.worklify.domain.application.model.ApplicationStatus.WITHDRAWN")
    boolean existsByCandidateIdAndCompanyId(@org.springframework.data.repository.query.Param("candidateId") Long candidateId,
                                            @org.springframework.data.repository.query.Param("companyId") Long companyId);

    @org.springframework.data.jpa.repository.Query("SELECT a.status, COUNT(a) FROM ApplicationJpaEntity a, JobPostingJpaEntity j " +
            "WHERE j.id = a.jobId AND j.companyId = :companyId AND a.status <> com.worklify.domain.application.model.ApplicationStatus.WITHDRAWN GROUP BY a.status")
    java.util.List<Object[]> countByCompanyIdGroupByStatus(@org.springframework.data.repository.query.Param("companyId") Long companyId);

    @org.springframework.data.jpa.repository.Query(value = "SELECT a FROM ApplicationJpaEntity a, JobPostingJpaEntity j " +
            "WHERE j.id = a.jobId AND j.companyId = :companyId AND a.status <> com.worklify.domain.application.model.ApplicationStatus.WITHDRAWN ORDER BY a.appliedAt DESC, a.id DESC",
            countQuery = "SELECT COUNT(a) FROM ApplicationJpaEntity a, JobPostingJpaEntity j WHERE j.id = a.jobId AND j.companyId = :companyId AND a.status <> com.worklify.domain.application.model.ApplicationStatus.WITHDRAWN")
    long countByStatusNot(com.worklify.domain.application.model.ApplicationStatus status);

    @org.springframework.data.jpa.repository.Query("SELECT a.jobId, COUNT(a) FROM ApplicationJpaEntity a " +
            "WHERE a.jobId IN :jobIds AND a.status <> com.worklify.domain.application.model.ApplicationStatus.WITHDRAWN " +
            "GROUP BY a.jobId")
    java.util.List<Object[]> countByJobIds(@org.springframework.data.repository.query.Param("jobIds") java.util.Collection<Long> jobIds);

    Page<ApplicationJpaEntity> findByCompanyId(@org.springframework.data.repository.query.Param("companyId") Long companyId, Pageable pageable);
}