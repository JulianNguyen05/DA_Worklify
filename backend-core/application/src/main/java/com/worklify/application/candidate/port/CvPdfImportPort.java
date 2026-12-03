package com.worklify.application.candidate.port;

public interface CvPdfImportPort {

    /** Nguồn của JSON ẩn: CV do Worklify xuất, hoặc JSON do trình tạo CV khác nhúng vào PDF. */
    enum Source { WORKLIFY, EXTERNAL }

    /**
     * @param json     nội dung JSON đọc được
     * @param source   WORKLIFY: đúng định dạng {settings, layout, data} của Worklify;
     *                 EXTERNAL: JSON của trình tạo CV khác, frontend tự chuyển sang dữ liệu Worklify
     * @param fileName tên file JSON nhúng trong PDF (vd "cv-data.json", "resume.json")
     */
    record EmbeddedCvJson(String json, Source source, String fileName) {}

    /**
     * Đọc JSON CV nhúng trong PDF (embedded file).
     * Ưu tiên cv-data.json của Worklify (PDF có marker WORKLIFY_CV_V1); nếu không có thì lấy file
     * JSON đầu tiên do trình tạo CV khác nhúng vào.
     *
     * @throws com.worklify.application.common.exception.CvPdfImportException
     *         nếu PDF hỏng hoặc không chứa file JSON nào.
     */
    EmbeddedCvJson extractEmbeddedCvJson(byte[] pdfBytes);
}
