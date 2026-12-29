package com.worklify.application.matching.service.impl;

import com.worklify.application.common.exception.AiServiceException;
import com.worklify.application.common.util.ContentVersion;
import com.worklify.application.matching.dto.CvJdScoreRequest;
import com.worklify.application.matching.dto.SkillMapScore;
import com.worklify.application.matching.dto.SkillMapScoreRequest;
import com.worklify.application.matching.port.CvJdScoringPort;
import com.worklify.domain.job.model.JobPosting;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Nhớ điểm đã chấm trong bộ nhớ (một bản backend), dùng chung cho trang tìm việc và bản đồ kỹ năng. Khoá gồm mã băm nội
 * dung hồ sơ và nội dung tin, nên sửa hồ sơ hoặc sửa tin là tự chấm lại, không cần xoá. Hết hạn sau 1 giờ để theo kịp khi
 * backend-ml đổi cách tính điểm.
 */
@Component
public class JobScoreCache {

    private static final int MAX_ENTRIES = 20_000;
    private static final long TTL_NANOS = Duration.ofHours(1).toNanos();

    private record Scored(SkillMapScore score, long savedAt) {
    }

    private final Map<String, Scored> entries = new LinkedHashMap<>(256, 0.75f, true) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, Scored> eldest) {
            return size() > MAX_ENTRIES;
        }
    };

    /** Điểm theo đúng thứ tự jobs; chỉ gửi backend-ml những tin chưa chấm với đúng nội dung hồ sơ và nội dung tin này. */
    List<SkillMapScore> score(CvJdScoringPort scoringPort, CvJdScoreRequest.Cv cv, List<JobPosting> jobs) {
        String cvVersion = ContentVersion.of(cv.getText(), cv.getSkills(), cv.getYearsOfExperience());
        SkillMapScore[] scores = new SkillMapScore[jobs.size()];
        List<Integer> missing = new ArrayList<>();
        List<CvJdScoreRequest.Jd> jds = new ArrayList<>();
        List<String> keys = new ArrayList<>();
        for (int i = 0; i < scores.length; i++) {
            CvJdScoreRequest.Jd jd = MatchInputs.toJdInput(jobs.get(i));
            String key = cvVersion + ":" + ContentVersion.of(jd.getText(), jd.getRequiredSkills(), jd.getMinYearsOfExperience());
            scores[i] = get(key);
            if (scores[i] == null) {
                missing.add(i);
                jds.add(jd);
                keys.add(key);
            }
        }
        if (!missing.isEmpty()) {
            List<SkillMapScore> results = scoringPort.scoreSkillMap(SkillMapScoreRequest.builder().cv(cv).jds(jds).build());
            if (results.size() != missing.size()) {
                throw new AiServiceException("Dịch vụ AI trả về kết quả chấm điểm không đầy đủ.");
            }
            for (int i = 0; i < results.size(); i++) {
                put(keys.get(i), results.get(i));
                scores[missing.get(i)] = results.get(i);
            }
        }
        return Arrays.asList(scores);
    }

    private synchronized SkillMapScore get(String key) {
        Scored entry = entries.get(key);
        if (entry != null && System.nanoTime() - entry.savedAt() > TTL_NANOS) {
            entries.remove(key);
            return null;
        }
        return entry == null ? null : entry.score();
    }

    private synchronized void put(String key, SkillMapScore score) {
        entries.put(key, new Scored(score, System.nanoTime()));
    }
}
