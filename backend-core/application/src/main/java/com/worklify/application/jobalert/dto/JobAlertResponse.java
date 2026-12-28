package com.worklify.application.jobalert.dto;

import java.time.LocalDateTime;
import java.util.List;

/** Tin hợp với ứng viên. `score` là điểm lúc báo; sửa hồ sơ sau đó thì điểm ở trang tin có thể khác. */
public record JobAlertResponse(Long jobId, String title, String companyName, String logoUrl, String location,
                               String salaryRange, int score, List<String> missingSkills, LocalDateTime createdAt) {
}
