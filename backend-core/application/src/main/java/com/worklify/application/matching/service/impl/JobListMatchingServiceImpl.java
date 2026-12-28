package com.worklify.application.matching.service.impl;

import com.worklify.application.candidate.service.CandidateService;
import com.worklify.application.common.dto.PageResponse;
import com.worklify.application.common.exception.AiServiceException;
import com.worklify.application.common.exception.ResourceNotFoundException;
import com.worklify.application.common.util.ContentVersion;
import com.worklify.application.job.service.JobService;
import com.worklify.application.matching.dto.CvJdScoreRequest;
import com.worklify.application.matching.dto.JobScoresResponse;
import com.worklify.application.matching.dto.RankedJobsResponse;
import com.worklify.application.matching.dto.SkillMapScore;
import com.worklify.application.matching.dto.SkillMapScoreRequest;
import com.worklify.application.matching.port.CvJdScoringPort;
import com.worklify.application.matching.service.JobListMatchingService;
import com.worklify.domain.auth.model.User;
import com.worklify.domain.auth.repository.UserRepository;
import com.worklify.domain.common.DomainPage;
import com.worklify.domain.common.DomainPageable;
import com.worklify.domain.job.model.JobPosting;
import com.worklify.domain.job.model.JobSearchFilter;
import com.worklify.domain.job.repository.JobPostingRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/** Không @Transactional: không giữ transaction trong lúc chờ backend-ml (như MatchingServiceImpl). */
@Service
@RequiredArgsConstructor
public class JobListMatchingServiceImpl implements JobListMatchingService {

    /** Giới hạn số JD một lần gọi của backend-ml (/scoring/skill-map). */
    static final int MAX_RANKED_JOBS = 200;

    private final UserRepository userRepository;
    private final CandidateService candidateService;
    private final JobPostingRepository jobPostingRepository;
    private final JobService jobService;
    private final CvJdScoringPort cvJdScoringPort;
    private final JobScoreCache cache;

    @Override
    public JobScoresResponse scorePage(String candidateEmail, JobSearchFilter filter, int page, int size) {
        CvJdScoreRequest.Cv cv = profileOf(candidateEmail);
        if (cv.getText().isBlank()) {
            return new JobScoresResponse(false, Map.of());
        }
        List<JobPosting> jobs = jobPostingRepository.searchOpenJobs(filter, LocalDateTime.now(), pageOf(page, size)).getContent();
        return new JobScoresResponse(true, score(cv, jobs));
    }

    @Override
    public RankedJobsResponse searchByScore(String candidateEmail, JobSearchFilter filter, int page, int size) {
        CvJdScoreRequest.Cv cv = profileOf(candidateEmail);
        if (cv.getText().isBlank()) {
            throw new IllegalArgumentException("Hồ sơ của bạn chưa có nội dung để chấm điểm, hãy cập nhật hồ sơ trước.");
        }
        DomainPage<JobPosting> found = jobPostingRepository.searchOpenJobs(filter, LocalDateTime.now(), pageOf(0, MAX_RANKED_JOBS));
        Map<Long, Double> scores = score(cv, found.getContent());
        // sorted() giữ thứ tự cũ khi bằng điểm: tin mới hơn đứng trước
        List<JobPosting> ranked = found.getContent().stream()
                .sorted(Comparator.comparingDouble((JobPosting j) -> scores.get(j.getId())).reversed()).toList();

        int from = (int) Math.min((long) page * size, ranked.size());
        List<JobPosting> shown = ranked.subList(from, Math.min(from + size, ranked.size()));
        return new RankedJobsResponse(
                new PageResponse<>(jobService.toResponses(shown), ranked.size(), (ranked.size() + size - 1) / size, page, size),
                shown.stream().collect(Collectors.toMap(JobPosting::getId, j -> scores.get(j.getId()))),
                found.getTotalElements());
    }

    private CvJdScoreRequest.Cv profileOf(String email) {
        User candidate = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản đang đăng nhập"));
        return MatchInputs.toCvInput(candidateService.getFullProfile(candidate.getId()));
    }

    /** Chỉ gửi backend-ml những tin chưa chấm với đúng nội dung hồ sơ và nội dung tin này. */
    private Map<Long, Double> score(CvJdScoreRequest.Cv cv, List<JobPosting> jobs) {
        String cvVersion = ContentVersion.of(cv.getText(), cv.getSkills(), cv.getYearsOfExperience());
        Map<Long, Double> scores = new HashMap<>();
        List<JobPosting> missing = new ArrayList<>();
        List<CvJdScoreRequest.Jd> jds = new ArrayList<>();
        List<String> keys = new ArrayList<>();
        for (JobPosting job : jobs) {
            CvJdScoreRequest.Jd jd = MatchInputs.toJdInput(job);
            String key = cvVersion + ":" + ContentVersion.of(jd.getText(), jd.getRequiredSkills(), jd.getMinYearsOfExperience());
            Double known = cache.get(key);
            if (known != null) {
                scores.put(job.getId(), known);
            } else {
                missing.add(job);
                jds.add(jd);
                keys.add(key);
            }
        }
        if (!missing.isEmpty()) {
            List<SkillMapScore> results = cvJdScoringPort.scoreSkillMap(SkillMapScoreRequest.builder().cv(cv).jds(jds).build());
            if (results.size() != missing.size()) {
                throw new AiServiceException("Dịch vụ AI trả về kết quả chấm điểm không đầy đủ.");
            }
            for (int i = 0; i < results.size(); i++) {
                double value = results.get(i).getScore();
                cache.put(keys.get(i), value);
                scores.put(missing.get(i).getId(), value);
            }
        }
        return scores;
    }

    private static DomainPageable pageOf(int page, int size) {
        return new DomainPageable() {
            @Override
            public int getPageNumber() { return page; }

            @Override
            public int getPageSize() { return size; }

            @Override
            public Pageable toSpringPageable() { return PageRequest.of(page, size); }
        };
    }
}
