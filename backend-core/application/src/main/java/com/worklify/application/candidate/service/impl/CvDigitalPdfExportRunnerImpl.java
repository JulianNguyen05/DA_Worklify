package com.worklify.application.candidate.service.impl;

import com.worklify.application.candidate.port.CvPdfExportPort;
import com.worklify.application.candidate.service.CvDigitalPdfExportRunner;
import com.worklify.application.common.port.FileStoragePort;
import com.worklify.domain.candidate.model.CvDocument;
import com.worklify.domain.candidate.repository.CvDocumentRepository;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class CvDigitalPdfExportRunnerImpl implements CvDigitalPdfExportRunner {

    private static final Logger log = LoggerFactory.getLogger(CvDigitalPdfExportRunnerImpl.class);

    private final CvPdfExportPort cvPdfExportPort;
    private final CvDocumentRepository cvDocumentRepository;
    private final FileStoragePort fileStoragePort;

    /** Nội dung đổi trong lúc render thì render lại, tối đa từng này lần (lần lưu mới cũng tự xếp một job riêng). */
    private static final int MAX_RENDERS = 3;

    /** Kiểm tra nội dung rồi ghi file phải liền nhau, nếu không bản PDF cũ có thể ghi đè bản mới. */
    private final Object writeLock = new Object();

    @Async("cvExportTaskExecutor")
    @Override
    public void exportAsync(Long cvId) {
        try {
            for (int i = 0; i < MAX_RENDERS; i++) {
                CvDocument cv = cvDocumentRepository.findById(cvId).orElse(null);
                if (cv == null || cv.getRawText() == null) {
                    log.info("CV id={} không còn tồn tại hoặc không có nội dung để xuất PDF, bỏ qua.", cvId);
                    return;
                }
                byte[] pdfBytes = cvPdfExportPort.exportDigitalPdf(cv.getRawText());
                if (persistIfCurrent(cv, pdfBytes)) {
                    return;
                }
            }
        } catch (Exception e) {
            // Nuốt lỗi có chủ đích: không có ai đang chờ response. CV vẫn dùng bình thường, chỉ thiếu file PDF;
            // lần khởi động sau MissingCvPdfRunner sẽ xuất lại.
            log.warn("Không thể sinh PDF số cho CV id={}: {}", cvId, e.getMessage(), e);
        }
    }

    /** false khi CV đã được sửa trong lúc render (PDF này là bản cũ, không ghi). */
    private boolean persistIfCurrent(CvDocument rendered, byte[] pdfBytes) {
        synchronized (writeLock) {
            CvDocument current = cvDocumentRepository.findById(rendered.getId()).orElse(null);
            if (current == null) {
                return true; // CV bị xoá trong lúc render: không còn gì để lưu
            }
            if (!rendered.getRawText().equals(current.getRawText())) {
                return false;
            }
            String relativePath = fileStoragePort.storeBytes(pdfBytes, "cv_digital_pdf",
                    String.valueOf(current.getCandidateId()), "cv_" + current.getId() + ".pdf");
            if (!cvDocumentRepository.updateDigitalPdfPath(current.getId(), "/uploads/" + relativePath)) {
                fileStoragePort.deleteFile(relativePath); // vừa bị xoá: không để lại file có thông tin cá nhân
            }
            return true;
        }
    }
}
