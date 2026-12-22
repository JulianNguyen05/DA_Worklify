package com.worklify.application.candidate.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class GeneratedCvRequest {
    @NotBlank(message = "Nội dung bản thảo không được để trống")
    // JSON nhúng vào PDF bị giới hạn 2MB khi đọc lại (PdfBoxCvJsonExtractorAdapter)
    @jakarta.validation.constraints.Size(max = 2_000_000, message = "Nội dung CV quá lớn")
    private String rawText;
}