package com.worklify.application.matching.dto;

import com.worklify.application.common.dto.PageResponse;
import com.worklify.application.job.dto.JobPostingResponse;

import java.util.Map;

/**
 * Kết quả tìm việc xếp theo điểm phù hợp (cao trước).
 *
 * @param scores      jobId → điểm của các tin trong trang
 * @param totalFound  số tin khớp bộ lọc; lớn hơn `jobs.totalElements` khi vượt số tin chấm được một lần
 */
public record RankedJobsResponse(PageResponse<JobPostingResponse> jobs, Map<Long, Double> scores, long totalFound) {
}
