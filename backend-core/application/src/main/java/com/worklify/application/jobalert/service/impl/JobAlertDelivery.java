package com.worklify.application.jobalert.service.impl;

import com.worklify.application.common.mail.NotificationMailer;
import com.worklify.application.matching.dto.CvJdScoreResponse;
import com.worklify.application.notification.service.NotificationService;
import com.worklify.domain.auth.model.User;
import com.worklify.domain.auth.repository.UserRepository;
import com.worklify.domain.employer.model.CompanyProfile;
import com.worklify.domain.employer.repository.CompanyProfileRepository;
import com.worklify.domain.job.model.JobPosting;
import com.worklify.domain.job.repository.JobPostingRepository;
import com.worklify.domain.jobalert.model.JobMatchAlert;
import com.worklify.domain.jobalert.repository.JobAlertRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/** Ghi tin đã báo kèm chuông trong cùng transaction, và gửi email gộp. */
@Component
@RequiredArgsConstructor
public class JobAlertDelivery {

    /** Quá số này trong ngày thì tin chỉ vào danh sách và email gộp, không thêm chuông. */
    static final int MAX_BELLS_PER_DAY = 5;
    /** Tin báo lâu hơn mức này mà chưa gửi email (đang tắt email) thì thôi. */
    public static final int EMAIL_WITHIN_DAYS = 2;
    private static final int MAX_JOBS_IN_EMAIL = 10;
    private static final int MAX_MISSING_SKILLS = 3;

    private final JobAlertRepository jobAlertRepository;
    private final NotificationService notificationService;
    private final NotificationMailer mailer;
    private final UserRepository userRepository;
    private final JobPostingRepository jobPostingRepository;
    private final CompanyProfileRepository companyProfileRepository;

    @Value("${worklify.frontend.base-url:http://localhost:5173}")
    private String frontendBaseUrl = "http://localhost:5173";

    /** @return số ứng viên được báo (bỏ người đã được báo tin này) */
    @Transactional
    public int alert(JobPosting job, String companyName, Map<Long, CvJdScoreResponse> matches) {
        LocalDateTime now = LocalDateTime.now();
        Map<Long, Long> alertedToday = jobAlertRepository.countSince(matches.keySet(), now.toLocalDate().atStartOfDay());
        int sent = 0;
        for (Map.Entry<Long, CvJdScoreResponse> match : matches.entrySet()) {
            Long userId = match.getKey();
            int score = (int) Math.round(match.getValue().getScore());
            String missing = missingSkills(match.getValue().getMissingSkills());
            if (!jobAlertRepository.saveIfAbsent(new JobMatchAlert(null, userId, job.getId(), score, missing, now))) {
                continue;
            }
            sent++;
            if (alertedToday.getOrDefault(userId, 0L) < MAX_BELLS_PER_DAY) {
                notificationService.notifyUser(userId, "Việc mới hợp với bạn: " + job.getTitle(),
                        summary(companyName, score, missing), "/jobs/" + job.getId());
            }
        }
        return sent;
    }

    /** Email gộp các tin mới của một người. Đánh dấu và gửi trong cùng transaction nên không gửi trùng. */
    @Transactional
    public void sendEmail(Long userId) {
        // Cắt về micro giây như cột DATETIME(6) để đọc lại đúng các dòng vừa đánh dấu
        LocalDateTime now = LocalDateTime.now().truncatedTo(ChronoUnit.MICROS);
        if (jobAlertRepository.markEmailed(userId, now.minusDays(EMAIL_WITHIN_DAYS), now) == 0) {
            return;
        }
        List<JobMatchAlert> alerts = jobAlertRepository.findOpenAlertsEmailedAt(userId, now, now);
        String email = userRepository.findById(userId).map(User::getEmail).map(e -> e.value()).orElse(null);
        if (alerts.isEmpty() || email == null) {
            return;
        }
        mailer.sendAfterCommit(email, "Worklify: " + alerts.size() + " việc mới hợp với bạn", buildBody(alerts),
                "jobAlert userId=" + userId + " " + LocalDate.now());
    }

    String buildBody(List<JobMatchAlert> alerts) {
        List<JobMatchAlert> shown = alerts.subList(0, Math.min(alerts.size(), MAX_JOBS_IN_EMAIL));
        Map<Long, JobPosting> jobs = jobPostingRepository.findAllByIds(shown.stream().map(JobMatchAlert::jobId).toList());
        Map<Long, CompanyProfile> companies = companyProfileRepository.findAllByIds(
                jobs.values().stream().map(JobPosting::getCompanyId).collect(Collectors.toSet()));
        String baseUrl = frontendBaseUrl.replaceAll("/+$", "");

        StringBuilder sb = new StringBuilder("Xin chào,\n\nCác tin tuyển dụng mới hợp với hồ sơ của bạn:\n");
        for (JobMatchAlert alert : shown) {
            JobPosting job = jobs.get(alert.jobId());
            if (job == null) continue;
            CompanyProfile company = companies.get(job.getCompanyId());
            sb.append("\n- ").append(job.getTitle()).append("\n  ")
                    .append(summary(company == null ? null : company.getCompanyName(), alert.score(), alert.missingSkills()))
                    .append("\n  ").append(baseUrl).append("/jobs/").append(job.getId()).append("\n");
        }
        if (alerts.size() > shown.size()) {
            sb.append("\nVà ").append(alerts.size() - shown.size()).append(" tin khác ở trang tổng quan: ")
                    .append(baseUrl).append("/candidate/dashboard\n");
        }
        return sb.append("\nĐiểm do AI chấm từ hồ sơ online của bạn, chỉ để tham khảo.")
                .append("\nĐổi mức điểm hoặc tắt email này: ").append(baseUrl).append("/candidate/settings")
                .append("\n\nĐội ngũ Worklify").toString();
    }

    private static String summary(String companyName, int score, String missing) {
        return (companyName == null || companyName.isBlank() ? "" : companyName + " · ")
                + "Phù hợp " + score + "/100" + (missing == null ? "" : " · Còn thiếu: " + missing);
    }

    /** Vài kỹ năng còn thiếu đầu tiên; null nếu không thiếu gì. */
    private static String missingSkills(List<String> skills) {
        if (skills == null || skills.isEmpty()) return null;
        String joined = skills.stream().limit(MAX_MISSING_SKILLS).collect(Collectors.joining(", "));
        return joined.length() <= JobMatchAlert.MAX_MISSING_SKILLS
                ? joined : joined.substring(0, JobMatchAlert.MAX_MISSING_SKILLS);
    }
}
