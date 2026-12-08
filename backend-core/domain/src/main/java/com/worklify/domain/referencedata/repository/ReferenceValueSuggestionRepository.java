package com.worklify.domain.referencedata.repository;

import com.worklify.domain.referencedata.model.ReferenceValueSuggestion;
import com.worklify.domain.referencedata.model.SuggestionRequester;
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

    List<ReferenceValueSuggestion> findByType(String type);

    /** Đề xuất ứng viên đã gửi hoặc đã đề xuất trùng (gộp), mới nhất trước. */
    List<ReferenceValueSuggestion> findByRequestedByUserId(Long userId);

    /** Đề xuất CREATE đang chờ duyệt cùng type + tên (không phân biệt hoa thường). */
    Optional<ReferenceValueSuggestion> findPendingCreate(String type, String name);

    /** Ghi nhận thêm một người đề xuất; đã có thì chỉ cập nhật level (nếu level mới khác null). */
    void addRequester(SuggestionRequester requester);

    /** Người đề xuất đã ghi nhận trong bảng người đề xuất (không gồm bản ghi cũ chỉ có requested_by_user_id). */
    List<SuggestionRequester> findRequesters(Long suggestionId);
}
