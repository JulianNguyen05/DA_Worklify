package com.worklify.domain.candidate.repository;

import com.worklify.domain.candidate.model.Language;

import java.util.List;
import java.util.Optional;

public interface LanguageRepository {
    Language save(Language education);
    Optional<Language> findById(Long id);
    List<Language> findByCandidateId(Long candidateId);
    /** Của nhiều hồ sơ một lần (tránh N+1 khi xếp hạng nhiều đơn). */
    List<Language> findByCandidateIds(java.util.Collection<Long> candidateIds);
    void deleteById(Long id);
    void deleteByCandidateId(Long candidateId);
    boolean existsByLanguageId(Long languageId);
    long countByLanguageId(Long languageId);

    /** Số hồ sơ dùng từng ngoại ngữ, một truy vấn; ngoại ngữ chưa ai dùng thì không có trong Map. */
    java.util.Map<Long, Long> countAllByLanguage();
}
