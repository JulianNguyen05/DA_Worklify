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

    /** Chỉ ghi cột đường dẫn PDF (không ghi đè tên, ảnh, nội dung vừa đổi). false khi CV đã bị xoá. */
    boolean updateDigitalPdfPath(Long id, String path);

    /** CV tạo trên Worklify chưa có file PDF (lần xuất trước lỗi hoặc backend tắt giữa chừng). */
    List<Long> findGeneratedIdsWithoutPdf();
    void deleteById(Long id);
}