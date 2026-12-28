package com.worklify.application.common.port;

import com.worklify.application.job.dto.ParsedJdResponse;
import org.springframework.web.multipart.MultipartFile;

public interface JdParsingPort {
    /** Nhờ backend-ml đọc JD từ file (Word, PDF, ảnh) hoặc chữ; đúng một trong hai khác null. Không lưu gì. */
    ParsedJdResponse extractJd(MultipartFile file, String text);
}
