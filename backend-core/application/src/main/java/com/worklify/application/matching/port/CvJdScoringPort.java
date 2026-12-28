package com.worklify.application.matching.port;

import com.worklify.application.matching.dto.CvJdBatchRequest;
import com.worklify.application.matching.dto.CvJdScoreRequest;
import com.worklify.application.matching.dto.CvJdScoreResponse;
import com.worklify.application.matching.dto.SkillMapScore;
import com.worklify.application.matching.dto.SkillMapScoreRequest;

import java.util.List;

/**
 * Cổng ra dịch vụ AI chấm điểm mức độ phù hợp giữa CV và JD (hiện thực bởi backend-ml).
 */
public interface CvJdScoringPort {

    CvJdScoreResponse score(CvJdScoreRequest request);

    /** Chấm nhiều CV với cùng một JD; kết quả cùng thứ tự với {@code request.cvs}. */
    List<CvJdScoreResponse> scoreBatch(CvJdBatchRequest request);

    /** Chấm một CV với nhiều JD, kèm từng yêu cầu kỹ năng; kết quả cùng thứ tự với {@code request.jds}. */
    List<SkillMapScore> scoreSkillMap(SkillMapScoreRequest request);
}
