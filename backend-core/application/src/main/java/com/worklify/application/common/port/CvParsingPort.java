package com.worklify.application.common.port;

import com.worklify.application.candidate.dto.ParsedCvResponse;
import org.springframework.web.multipart.MultipartFile;

public interface CvParsingPort {
    /**
     * Gửi file CV (PDF/ảnh) sang backend-ml để đọc chữ (OCR nếu cần) và tách trường bằng bộ luật,
     * có thể nhờ LLM đọc thêm theo mode. Trả về dữ liệu kèm confidence — KHÔNG lưu vào DB, chỉ dùng
     * để prefill CV Builder cho người dùng review.
     */
    ParsedCvResponse extractCv(MultipartFile file, CvParsingMode mode);
}
