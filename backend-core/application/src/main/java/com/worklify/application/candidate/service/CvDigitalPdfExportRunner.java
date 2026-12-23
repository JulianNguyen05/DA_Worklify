package com.worklify.application.candidate.service;

public interface CvDigitalPdfExportRunner {
    /**
     * Xuất PDF cho nội dung đang lưu của CV, chạy nền: không trả kết quả, không throw ra ngoài.
     * Gọi sau khi nội dung CV đã commit.
     */
    void exportAsync(Long cvId);
}
