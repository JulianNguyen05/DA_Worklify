package com.worklify.domain.candidate.repository;

import com.worklify.domain.candidate.model.CvDocument;
import java.util.List;
import java.util.Optional;

public interface CvDocumentRepository {
    CvDocument save(CvDocument cvDocument);
    Optional<CvDocument> findById(Long id);
    /** CV theo id, một truy vấn cho cả trang. Danh sách rỗng → map rỗng, không truy vấn. */
    java.util.Map<Long, CvDocument> findAllByIds(java.util.Collection<Long> ids);
    List<CvDocument> findByCandidateId(Long candidateId);

    long countByCandidateId(Long candidateId);
    void deleteById(Long id);
}