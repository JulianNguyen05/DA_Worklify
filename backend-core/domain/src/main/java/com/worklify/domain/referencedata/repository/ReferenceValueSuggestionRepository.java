package com.worklify.domain.referencedata.repository;

import com.worklify.domain.common.DomainPage;
import com.worklify.domain.common.DomainPageable;
import com.worklify.domain.referencedata.model.ReferenceValueSuggestion;
import com.worklify.domain.referencedata.model.SuggestionStatus;

import java.util.List;
import java.util.Optional;

/**
 * Port (outbound) cho ReferenceValueSuggestion — phục vụ flow candidate đề xuất
 * skill/language mới và admin duyệt/từ chối.
 */
public interface ReferenceValueSuggestionRepository {

    ReferenceValueSuggestion save(ReferenceValueSuggestion suggestion);

    Optional<ReferenceValueSuggestion> findById(Long id);

    List<ReferenceValueSuggestion> findByStatus(SuggestionStatus status);

    /** Đề xuất theo trạng thái, mới nhất trước. */
    DomainPage<ReferenceValueSuggestion> findByStatus(SuggestionStatus status, DomainPageable pageable);

    List<ReferenceValueSuggestion> findByType(String type);

    /** Đề xuất của một ứng viên, mới nhất trước. */
    List<ReferenceValueSuggestion> findByRequestedByUserId(Long userId);
}