package com.worklify.application.matching.service;

import com.worklify.application.matching.dto.ApplicationMatchResponse;
import com.worklify.application.matching.dto.ApplyCvSuggestionRequest;
import com.worklify.application.matching.dto.CvAdviceResponse;
import com.worklify.application.matching.dto.CvJdScoreResponse;
import com.worklify.application.matching.dto.SkillMapResponse;

import java.util.List;

public interface MatchingService {

    /**
     * Chấm điểm hồ sơ online của ứng viên đang đăng nhập so với một tin tuyển dụng.
     *
     * @param candidateEmail email của ứng viên lấy từ JWT (không tin userId do client gửi lên)
     */
    CvJdScoreResponse scoreCandidateForJob(String candidateEmail, Long jobId);

    /**
     * Chấm điểm và xếp hạng (điểm cao trước) mọi hồ sơ ứng tuyển của một tin tuyển dụng.
     * Chỉ nhà tuyển dụng sở hữu tin này mới được xem.
     *
     * @param employerEmail email của nhà tuyển dụng lấy từ JWT
     */
    List<ApplicationMatchResponse> rankApplicationsForJob(String employerEmail, Long jobId);

    /**
     * Bản đồ kỹ năng của ứng viên đang đăng nhập: điểm hồ sơ online với các tin đang mở (mới nhất trước), kèm yêu cầu
     * kỹ năng từng tin. Chỉ đọc, không gọi LLM nên không tính lượt theo gói.
     */
    SkillMapResponse getSkillMap(String candidateEmail);

    /**
     * Agent gợi ý viết lại phần giới thiệu / kinh nghiệm / dự án trong hồ sơ online của ứng viên
     * cho sát với một tin tuyển dụng (backend-ml + LLM chạy bằng Ollama).
     */
    CvAdviceResponse adviseCandidateForJob(String candidateEmail, Long jobId);

    /**
     * Ghi nội dung của một gợi ý vào hồ sơ của chính ứng viên đang đăng nhập.
     */
    void applySuggestion(String candidateEmail, ApplyCvSuggestionRequest request);
}
