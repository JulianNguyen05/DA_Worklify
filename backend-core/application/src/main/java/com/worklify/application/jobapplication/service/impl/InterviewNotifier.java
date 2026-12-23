package com.worklify.application.jobapplication.service.impl;

import com.worklify.application.common.mail.NotificationMailer;
import com.worklify.application.jobapplication.dto.ApplicationResponse;
import com.worklify.application.jobapplication.dto.InterviewDto;
import com.worklify.application.notification.service.NotificationService;
import com.worklify.domain.auth.repository.UserRepository;
import com.worklify.domain.employer.repository.CompanyProfileRepository;
import com.worklify.domain.interview.model.InterviewMode;
import com.worklify.domain.interview.model.InterviewStatus;
import com.worklify.domain.job.repository.JobPostingRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/**
 * Báo về lịch phỏng vấn. Ứng viên: chuông + email khi có lịch mới, đổi lịch và nhắc lịch. Nhà tuyển dụng: chuông,
 * thêm email khi ứng viên xin đổi lịch vì cần xử lý trước giờ hẹn.
 */
@Component
@RequiredArgsConstructor
public class InterviewNotifier {

    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("HH:mm EEEE, dd/MM/yyyy", Locale.of("vi", "VN"));
    private static final String CANDIDATE_LINK = "/candidate/applications";

    private final NotificationService notificationService;
    private final NotificationMailer mailer;
    private final JobPostingRepository jobPostingRepository;
    private final CompanyProfileRepository companyProfileRepository;
    private final UserRepository userRepository;

    @Value("${worklify.frontend.base-url:http://localhost:5173}")
    private String frontendBaseUrl = "http://localhost:5173";

    public void scheduled(ApplicationResponse app, boolean updated) {
        InterviewDto interview = app.getInterview();
        String title = (updated ? "Lịch phỏng vấn \"" : "Mời phỏng vấn \"") + app.getJobTitle()
                + (updated ? "\" có thay đổi" : "\"");
        notificationService.notifyUser(app.getCandidateId(), title, summary(interview), CANDIDATE_LINK);
        String ask = interview.status() == InterviewStatus.PROPOSED
                ? "Vui lòng xác nhận hoặc xin đổi lịch tại: " : "Xem chi tiết: ";
        mail(app.getCandidateEmail(), title,
                (updated ? "Nhà tuyển dụng vừa cập nhật lịch phỏng vấn" : "Bạn được mời phỏng vấn")
                        + " cho vị trí " + position(app) + ".\n\n" + details(interview), ask, CANDIDATE_LINK, app);
    }

    public void responded(ApplicationResponse app) {
        InterviewDto interview = app.getInterview();
        boolean confirmed = interview.status() == InterviewStatus.CONFIRMED;
        String title = candidate(app) + (confirmed ? " đã xác nhận phỏng vấn" : " xin đổi lịch phỏng vấn");
        String when = "Vị trí \"" + app.getJobTitle() + "\", " + format(interview.scheduledAt()) + ".";
        String message = interview.candidateMessage() == null ? when : when + " Lời nhắn: " + interview.candidateMessage();
        Long employerId = employerId(app);
        if (employerId == null) return;
        notificationService.notifyUser(employerId, title, message, employerLink(app));
        if (!confirmed) {
            mail(email(employerId), title, candidate(app) + " xin đổi lịch phỏng vấn vị trí \"" + app.getJobTitle()
                            + "\" (lịch đang hẹn: " + format(interview.scheduledAt()) + ").\n\nLời nhắn của ứng viên:\n"
                            + interview.candidateMessage() + "\n", "Gửi lịch mới tại: ", employerLink(app), app);
        }
    }

    public void reminder(ApplicationResponse app) {
        InterviewDto interview = app.getInterview();
        String title = "Nhắc lịch phỏng vấn \"" + app.getJobTitle() + "\"";
        notificationService.notifyUser(app.getCandidateId(), title, summary(interview), CANDIDATE_LINK);
        mail(app.getCandidateEmail(), title, "Bạn có lịch phỏng vấn sắp tới cho vị trí " + position(app) + ".\n\n"
                + details(interview), interview.status() == InterviewStatus.PROPOSED
                ? "Bạn chưa xác nhận lịch này, vui lòng trả lời tại: " : "Xem chi tiết: ", CANDIDATE_LINK, app);
        Long employerId = employerId(app);
        if (employerId != null) {
            notificationService.notifyUser(employerId, title, candidate(app) + ", " + summary(interview)
                    + (interview.status() == InterviewStatus.PROPOSED ? " Ứng viên chưa xác nhận." : ""), employerLink(app));
        }
    }

    private void mail(String to, String subject, String content, String linkLabel, String link, ApplicationResponse app) {
        mailer.sendAfterCommit(to, "Worklify: " + subject, "Xin chào,\n\n" + content + "\n" + linkLabel
                + frontendBaseUrl.replaceAll("/+$", "") + link + "\n\nĐội ngũ Worklify", "interview applicationId=" + app.getId());
    }

    private static String details(InterviewDto i) {
        StringBuilder sb = new StringBuilder("Thời gian: ").append(format(i.scheduledAt()))
                .append(" (").append(i.durationMinutes()).append(" phút, giờ Việt Nam)\n")
                .append("Hình thức: ").append(modeLabel(i.mode())).append("\n");
        if (i.mode() == InterviewMode.ONLINE) {
            sb.append("Link: ").append(i.location() == null ? "nhà tuyển dụng sẽ gửi sau" : i.location()).append("\n");
        } else if (i.location() != null) {
            sb.append("Địa điểm: ").append(i.location()).append("\n");
        }
        if (i.note() != null) sb.append("\nLời nhắn từ nhà tuyển dụng:\n").append(i.note()).append("\n");
        return sb.toString();
    }

    private static String summary(InterviewDto i) {
        return format(i.scheduledAt()) + ", " + modeLabel(i.mode()).toLowerCase(Locale.ROOT)
                + (i.location() != null ? ": " + i.location() : "") + ".";
    }

    private static String modeLabel(InterviewMode mode) {
        return switch (mode) {
            case ONLINE -> "Trực tuyến";
            case ONSITE -> "Tại văn phòng";
            case PHONE -> "Qua điện thoại";
        };
    }

    static String format(LocalDateTime at) {
        return TIME.format(at);
    }

    private static String position(ApplicationResponse app) {
        return "\"" + app.getJobTitle() + "\"" + (app.getCompanyName() != null ? " tại " + app.getCompanyName() : "");
    }

    private static String candidate(ApplicationResponse app) {
        return app.getCandidateName() == null || app.getCandidateName().isBlank() ? "Ứng viên" : app.getCandidateName();
    }

    private static String employerLink(ApplicationResponse app) {
        return "/employer/applications/" + app.getId();
    }

    private Long employerId(ApplicationResponse app) {
        return jobPostingRepository.findById(app.getJobId())
                .flatMap(job -> companyProfileRepository.findById(job.getCompanyId()))
                .map(company -> company.getUserId()).orElse(null);
    }

    private String email(Long userId) {
        return userRepository.findById(userId).map(u -> u.getEmail() != null ? u.getEmail().value() : null).orElse(null);
    }
}
