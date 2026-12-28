package com.worklify.application.job.service;

import com.worklify.application.job.dto.ParsedJdResponse;
import org.springframework.web.multipart.MultipartFile;

public interface JdImportService {

    /** Giới hạn chữ dán vào, bằng giới hạn ô mô tả của tin. */
    int MAX_TEXT_LENGTH = 20_000;

    /** Đọc JD có sẵn (file hoặc chữ dán vào) để điền sẵn form đăng tin; nhà tuyển dụng xem lại rồi mới đăng. */
    ParsedJdResponse importJd(MultipartFile file, String text);
}
