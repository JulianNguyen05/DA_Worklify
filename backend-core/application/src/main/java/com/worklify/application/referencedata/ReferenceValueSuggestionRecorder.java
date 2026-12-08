package com.worklify.application.referencedata;

import com.worklify.domain.referencedata.model.ReferenceValueSuggestion;
import com.worklify.domain.referencedata.model.SuggestionRequester;
import com.worklify.domain.referencedata.repository.ReferenceValueSuggestionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * Ghi nhận đề xuất thêm mới Kỹ năng/Ngôn ngữ của ứng viên, gộp đề xuất trùng:
 * nếu đã có đề xuất CREATE đang chờ duyệt cùng type + tên (không phân biệt hoa thường, đã trim)
 * thì chỉ thêm người đề xuất vào đề xuất đó, không tạo dòng mới.
 * Nơi gọi tự kiểm tra giá trị đã có trong danh mục hay chưa.
 */
@Component
@RequiredArgsConstructor
public class ReferenceValueSuggestionRecorder {

    private final ReferenceValueSuggestionRepository suggestionRepository;

    public ReferenceValueSuggestion record(String type, String name, Long userId, String level) {
        String normalizedType = requireSupportedType(type);
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("Tên đề xuất không được để trống");
        }
        String trimmedName = name.trim().replaceAll("\\s+", " ");

        ReferenceValueSuggestion suggestion = suggestionRepository.findPendingCreate(normalizedType, trimmedName)
                .orElseGet(() -> suggestionRepository.save(
                        ReferenceValueSuggestion.createNew(normalizedType, trimmedName, userId)));
        suggestionRepository.addRequester(SuggestionRequester.of(suggestion.getId(), userId, level));
        return suggestion;
    }

    public static String requireSupportedType(String type) {
        String normalized = type == null ? "" : type.trim().toUpperCase();
        if (!ReferenceValueType.SKILL.equals(normalized) && !ReferenceValueType.LANGUAGE.equals(normalized)) {
            throw new IllegalArgumentException("Loại danh mục không hợp lệ (chỉ SKILL hoặc LANGUAGE).");
        }
        return normalized;
    }
}
