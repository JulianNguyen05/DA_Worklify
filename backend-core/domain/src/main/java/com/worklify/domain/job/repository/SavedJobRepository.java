// File: \backend-core\domain\src\main\java\com\smartmatch\domain\job\repository\SavedJobRepository.java
package com.worklify.domain.job.repository;

import com.worklify.domain.job.model.SavedJob;
import com.worklify.domain.common.DomainPage;
import com.worklify.domain.common.DomainPageable;
import java.util.Optional;

public interface SavedJobRepository {
    SavedJob save(SavedJob savedJob);

    /** Lưu tin nếu chưa lưu; đã lưu (kể cả do request khác vừa ghi) thì không làm gì. */
    void saveIfAbsent(Long candidateId, Long jobId);
    Optional<SavedJob> findByCandidateIdAndJobId(Long candidateId, Long jobId);
    DomainPage<SavedJob> findByCandidateId(Long candidateId, DomainPageable pageable);
    void delete(SavedJob savedJob);
    java.util.List<Long> findJobIdsByCandidateId(Long candidateId);
}