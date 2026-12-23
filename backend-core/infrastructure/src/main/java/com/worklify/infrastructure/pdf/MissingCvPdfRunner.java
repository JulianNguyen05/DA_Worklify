package com.worklify.infrastructure.pdf;

import com.worklify.application.candidate.service.CvDigitalPdfExportRunner;
import com.worklify.domain.candidate.repository.CvDocumentRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.task.TaskRejectedException;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Lúc khởi động, xuất lại PDF cho các CV tạo trên Worklify còn thiếu file (lần xuất trước lỗi, hoặc backend tắt khi
 * đang xuất). Không có bước này thì nhà tuyển dụng mở CV đã nộp luôn gặp 404.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class MissingCvPdfRunner {

    private final CvDocumentRepository cvDocumentRepository;
    private final CvDigitalPdfExportRunner exportRunner;

    @EventListener(ApplicationReadyEvent.class)
    public void exportMissing() {
        List<Long> ids = cvDocumentRepository.findGeneratedIdsWithoutPdf();
        if (ids.isEmpty()) {
            return;
        }
        log.info("Xuất lại PDF cho {} CV còn thiếu file", ids.size());
        try {
            ids.forEach(exportRunner::exportAsync);
        } catch (TaskRejectedException e) {
            log.warn("Hàng chờ xuất PDF đã đầy, phần còn lại sẽ xuất ở lần khởi động sau");
        }
    }
}
