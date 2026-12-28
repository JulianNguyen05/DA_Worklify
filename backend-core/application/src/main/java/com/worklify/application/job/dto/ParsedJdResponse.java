package com.worklify.application.job.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.time.LocalDate;
import java.util.List;

/**
 * Dữ liệu đọc được từ JD để điền sẵn form đăng tin (khớp ParsedJdResponse ở backend-ml). Trường không đọc được là
 * null. description/requirements mỗi ý một dòng: "- " là gạch đầu dòng, "## " là tiêu đề nhỏ (frontend đổi ra HTML).
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record ParsedJdResponse(String title, String location, String workType, String industry,
                               Integer salaryMin, Integer salaryMax, String salaryText, LocalDate deadline,
                               String description, String requirements, String extractionMethod,
                               List<String> warnings) {
}
