package com.worklify.application.jobalert.service.impl;

import com.worklify.application.candidate.dto.CandidateProfileFullResponse;
import com.worklify.application.candidate.service.CandidateService;
import com.worklify.application.common.exception.AiServiceException;
import com.worklify.application.matching.dto.CvJdBatchRequest;
import com.worklify.application.matching.dto.CvJdScoreRequest;
import com.worklify.application.matching.dto.CvJdScoreResponse;
import com.worklify.application.matching.port.CvJdScoringPort;
import com.worklify.application.matching.service.impl.MatchInputs;
import com.worklify.domain.employer.model.CompanyProfile;
import com.worklify.domain.employer.repository.CompanyProfileRepository;
import com.worklify.domain.job.model.JobPosting;
import com.worklify.domain.job.repository.JobPostingRepository;
import com.worklify.domain.jobalert.model.JobAlertSettings;
import com.worklify.domain.jobalert.model.QueuedJob;
import com.worklify.domain.jobalert.repository.JobAlertRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Chạy nền (JobAlertScheduler gọi): lấy tin trong hàng chờ, chấm với hồ sơ ứng viên theo từng nhóm rồi giao cho
 * {@link JobAlertDelivery} ghi và báo. Không đặt @Transactional ở đây để không giữ transaction trong lúc chờ backend-ml.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class JobAlertProcessor {

    /** Số hồ sơ mỗi lần gọi backend-ml (giới hạn của ML là 500, chấm trên CPU nên chia nhỏ). */
    static final int BATCH_SIZE = 100;
    private static final int JOBS_PER_ROUND = 20;
    private static final Duration LEASE = Duration.ofMinutes(30);
    /** backend-ml tắt lâu hơn mức này thì bỏ: tin không còn "mới" nữa. */
    static final Duration GIVE_UP_AFTER = Duration.ofHours(24);

    private final JobAlertRepository jobAlertRepository;
    private final JobPostingRepository jobPostingRepository;
    private final CompanyProfileRepository companyProfileRepository;
    private final CandidateService candidateService;
    private final CvJdScoringPort cvJdScoringPort;
    private final JobAlertDelivery delivery;

    public void processDueJobs() {
        for (Long jobId : jobAlertRepository.findDueJobIds(LocalDateTime.now(), JOBS_PER_ROUND)) {
            LocalDateTime now = LocalDateTime.now();
            jobAlertRepository.claim(jobId, now, now.plus(LEASE)).ifPresent(this::process);
        }
    }

    void process(QueuedJob queued) {
        try {
            int sent = scoreAndAlert(queued.jobId());
            jobAlertRepository.finish(queued);
            log.info("Báo việc hợp: tin {} gửi tới {} ứng viên", queued.jobId(), sent);
        } catch (RuntimeException e) {
            LocalDateTime now = LocalDateTime.now();
            if (queued.requestedAt().plus(GIVE_UP_AFTER).isBefore(now)) {
                log.error("Bỏ báo việc hợp cho tin {} sau {} lần thử", queued.jobId(), queued.attempts(), e);
                jobAlertRepository.finish(queued);
                return;
            }
            // 2, 4, 8... phút, tối đa 1 giờ. Ứng viên đã báo ở nhóm trước không bị chấm hay báo lại.
            LocalDateTime retryAt = now.plusMinutes(Math.min(60, 1L << Math.min(queued.attempts(), 6)));
            log.warn("Chưa báo được việc hợp cho tin {} (lần {}), thử lại lúc {}: {}",
                    queued.jobId(), queued.attempts(), retryAt, e.toString());
            jobAlertRepository.retryAt(queued, retryAt);
        }
    }

    private int scoreAndAlert(Long jobId) {
        int sent = 0;
        long afterUserId = 0;
        while (true) {
            // Đọc lại trước mỗi nhóm: tin có thể vừa bị đóng, sửa (về chờ duyệt) hoặc công ty vừa bị ẩn
            JobPosting job = jobPostingRepository.findById(jobId).orElse(null);
            if (job == null || !job.isOpenForApplications(LocalDateTime.now())
                    || companyProfileRepository.isHiddenFromPublic(job.getCompanyId())) {
                return sent;
            }
            List<Long> userIds = jobAlertRepository.findCandidateIdsToScore(jobId, afterUserId, BATCH_SIZE);
            if (userIds.isEmpty()) {
                return sent;
            }
            afterUserId = userIds.get(userIds.size() - 1);
            sent += alertBatch(job, userIds);
        }
    }

    private int alertBatch(JobPosting job, List<Long> userIds) {
        Map<Long, CandidateProfileFullResponse> profiles = candidateService.getProfilesForMatching(userIds);
        List<Long> scoredIds = new ArrayList<>();
        List<CvJdScoreRequest.Cv> cvs = new ArrayList<>();
        for (Long userId : userIds) {
            CandidateProfileFullResponse profile = profiles.get(userId);
            if (profile == null) continue;
            CvJdScoreRequest.Cv cv = MatchInputs.toCvInput(profile);
            // Hồ sơ mới tạo, chưa có nội dung: không chấm được
            if (cv.getText().isBlank()) continue;
            scoredIds.add(userId);
            cvs.add(cv);
        }
        if (cvs.isEmpty()) {
            return 0;
        }
        List<CvJdScoreResponse> scores = cvJdScoringPort.scoreBatch(
                CvJdBatchRequest.builder().jd(MatchInputs.toJdInput(job)).cvs(cvs).build());
        if (scores.size() != cvs.size()) {
            throw new AiServiceException("Dịch vụ AI trả về kết quả chấm điểm không đầy đủ.");
        }

        Map<Long, JobAlertSettings> settings = jobAlertRepository.getSettings(scoredIds);
        Map<Long, CvJdScoreResponse> matches = new LinkedHashMap<>();
        for (int i = 0; i < scoredIds.size(); i++) {
            Double score = scores.get(i).getScore();
            if (score != null && settings.get(scoredIds.get(i)).accepts(score)) {
                matches.put(scoredIds.get(i), scores.get(i));
            }
        }
        if (matches.isEmpty()) {
            return 0;
        }
        String companyName = companyProfileRepository.findById(job.getCompanyId())
                .map(CompanyProfile::getCompanyName).orElse(null);
        return delivery.alert(job, companyName, matches);
    }
}
