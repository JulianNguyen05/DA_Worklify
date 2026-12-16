package com.worklify.domain.referencedata.model;

/**
 * Loại đề xuất đối với 1 ReferenceValue (SKILL/LANGUAGE).
 * - CREATE: thêm giá trị mới. targetReferenceValueId = null khi ứng viên đề xuất ngôn ngữ (chờ duyệt);
 *           khác null khi ứng viên đã tự thêm kỹ năng (hậu kiểm, xem alreadyInCatalog()).
 * - EDIT / DELETE: kiểu cũ, không còn tạo mới (admin sửa danh mục trực tiếp); giữ lại để đọc và
 *           xử lý các đề xuất cũ còn trong DB.
 */
public enum SuggestionType {
    CREATE,
    EDIT,
    DELETE
}