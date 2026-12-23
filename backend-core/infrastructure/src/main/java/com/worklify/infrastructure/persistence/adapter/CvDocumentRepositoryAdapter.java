package com.worklify.infrastructure.persistence.adapter;

import com.worklify.domain.candidate.model.CvDocument;
import com.worklify.domain.candidate.repository.CvDocumentRepository;
import com.worklify.infrastructure.persistence.mapper.CandidateEntityMapper;
import com.worklify.infrastructure.persistence.repository.CvDocumentJpaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Component
@RequiredArgsConstructor
public class CvDocumentRepositoryAdapter implements CvDocumentRepository {
    private final CvDocumentJpaRepository jpaRepository;
    private final CandidateEntityMapper mapper;

    @Override
    public CvDocument save(CvDocument cvDocument) {
        return mapper.toDomain(jpaRepository.save(mapper.toEntity(cvDocument)));
    }

    @Override
    public Optional<CvDocument> findById(Long id) {
        return jpaRepository.findById(id).map(mapper::toDomain);
    }

    @Override
    public java.util.Map<Long, CvDocument> findAllByIds(java.util.Collection<Long> ids) {
        if (ids == null || ids.isEmpty()) return java.util.Map.of();
        java.util.Map<Long, CvDocument> out = new java.util.HashMap<>();
        jpaRepository.findAllById(new java.util.HashSet<>(ids)).forEach(e -> {
            CvDocument d = mapper.toDomain(e);
            out.put(d.getId(), d);
        });
        return out;
    }

    @Override
    public long countByCandidateId(Long candidateId) {
        return jpaRepository.countByCandidateId(candidateId);
    }

    @Override
    public List<CvDocument> findByCandidateId(Long candidateId) {
        return jpaRepository.findByCandidateId(candidateId).stream()
                .map(mapper::toDomain)
                .collect(Collectors.toList());
    }

    @Override
    public boolean updateDigitalPdfPath(Long id, String path) {
        return jpaRepository.updateDigitalPdfPath(id, path) == 1;
    }

    @Override
    public List<Long> findGeneratedIdsWithoutPdf() {
        return jpaRepository.findGeneratedIdsWithoutPdf();
    }

    @Override
    public void deleteById(Long id) {
        jpaRepository.deleteById(id);
    }
}