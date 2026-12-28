package com.worklify.application.matching.service;

import com.worklify.application.matching.dto.JobScoresResponse;
import com.worklify.application.matching.dto.RankedJobsResponse;
import com.worklify.domain.job.model.JobSearchFilter;

/** Điểm phù hợp ngay trên trang tìm việc. Không gọi LLM nên không tính lượt theo gói. */
public interface JobListMatchingService {

    /** Điểm các tin của đúng trang danh sách mà /jobs/search trả với cùng bộ lọc (mới nhất trước). */
    JobScoresResponse scorePage(String candidateEmail, JobSearchFilter filter, int page, int size);

    /** Tìm việc rồi xếp theo điểm; chấm tối đa 200 tin mới nhất khớp bộ lọc. */
    RankedJobsResponse searchByScore(String candidateEmail, JobSearchFilter filter, int page, int size);
}
