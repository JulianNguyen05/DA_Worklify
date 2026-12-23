package com.worklify.infrastructure.persistence.repository;

import com.worklify.infrastructure.persistence.entity.CvDocumentJpaEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Repository
public interface CvDocumentJpaRepository extends JpaRepository<CvDocumentJpaEntity, Long> {
    List<CvDocumentJpaEntity> findByCandidateId(Long candidateId);

    long countByCandidateId(Long candidateId);

    @Modifying
    @Transactional
    @Query("UPDATE CvDocumentJpaEntity c SET c.digitalPdfPath = :path WHERE c.id = :id")
    int updateDigitalPdfPath(@Param("id") Long id, @Param("path") String path);

    @Query("SELECT c.id FROM CvDocumentJpaEntity c WHERE c.isGenerated = true AND c.digitalPdfPath IS NULL ORDER BY c.id")
    List<Long> findGeneratedIdsWithoutPdf();
}