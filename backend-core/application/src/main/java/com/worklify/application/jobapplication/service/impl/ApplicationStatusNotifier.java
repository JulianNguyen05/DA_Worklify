package com.worklify.application.jobapplication.service.impl;

import com.worklify.application.common.mail.NotificationMailer;
import com.worklify.application.notification.service.NotificationService;
import com.worklify.domain.application.model.Application;
import com.worklify.domain.application.model.ApplicationStatus;
import com.worklify.domain.auth.repository.UserRepository;
import com.worklify.domain.employer.repository.CompanyProfileRepository;
import com.worklify.domain.job.model.JobPosting;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Báo về đơn ứng tuyển: thông báo trong ứng dụng (chuông) cho ứng viên và nhà tuyển dụng, cộng email cho
 * ứng viên khi đổi trạng thái đơn, qua {@link NotificationMailer}
 * (sau khi commit, trên luồng riêng; lỗi SMTP chỉ ghi log vì ứng viên vẫn thấy ở mục "Việc đã ứng tuyển").
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class ApplicationStatusNotifier {

    private final UserRepository userRepository;
    private final NotificationMailer mailer;
    private final NotificationService notificationService;
    private final CompanyProfileRepository companyProfileRepository;

    @Value("${worklify.frontend.base-url:http://localhost:5173}")
    private String frontendBaseUrl = "http://localhost:5173";

    public void notifyCandidate(Application application, String jobTitle, String companyName) {
        notificationService.notifyUser(application.getCandidateId(),
                "Hồ sơ \"" + nullToDash(jobTitle) + "\" " + statusPhrase(application.getStatus()),
                application.getStatusNote() != null ? "Lời nhắn: " + application.getStatusNote() : companyName,
                "/candidate/applications");

        String email = userRepository.findById(application.getCandidateId())
                .map(u -> u.getEmail() != null ? u.getEmail().value() : null)
                .orElse(null);
        if (email == null) return;

        String subject = "Worklify: Hồ sơ ứng tuyển \"" + nullToDash(jobTitle) + "\" " + statusPhrase(application.getStatus());
        String body = buildBody(application, jobTitle, companyName);
        mailer.sendAfterCommit(email, subject, body, "applicationId=" + application.getId());
    }

    /** Có hồ sơ mới: chỉ báo bằng chuông, không gửi email để tin đông ứng viên không làm đầy hộp thư. */
    public void notifyEmployer(Application application, JobPosting job, String candidateName) {
        companyProfileRepository.findById(job.getCompanyId()).ifPresent(company -> notificationService.notifyUser(
                company.getUserId(),
                "Hồ sơ mới cho tin \"" + nullToDash(job.getTitle()) + "\"",
                (candidateName == null || candidateName.isBlank() ? "Một ứng viên" : candidateName) + " vừa ứng tuyển.",
                "/employer/applications/" + application.getId()));
    }

    String buildBody(Application application, String jobTitle, String companyName) {
        StringBuilder sb = new StringBuilder("Xin chào,\n\n")
                .append("Hồ sơ của bạn cho vị trí \"").append(nullToDash(jobTitle)).append("\"")
                .append(companyName != null ? " tại " + companyName : "")
                .append(" ").append(statusPhrase(application.getStatus())).append(".\n");
        if (application.getStatusNote() != null) {
            sb.append("\nLời nhắn từ nhà tuyển dụng:\n").append(application.getStatusNote()).append("\n");
        }
        sb.append("\nXem chi tiết: ").append(frontendBaseUrl.replaceAll("/+$", ""))
                .append("/candidate/applications\n\nĐội ngũ Worklify");
        return sb.toString();
    }

    static String statusPhrase(ApplicationStatus status) {
        return switch (status) {
            case PENDING -> "đang chờ xem xét";
            case REVIEWED -> "đã được nhà tuyển dụng xem";
            case INTERVIEW_SCHEDULED -> "được mời phỏng vấn";
            case ACCEPTED -> "đã được chấp nhận";
            case REJECTED -> "chưa phù hợp lần này";
            case WITHDRAWN -> "đã được bạn rút"; // không gửi email khi rút, chỉ để switch đủ trường hợp
        };
    }

    private static String nullToDash(String s) {
        return s == null ? "-" : s;
    }
}
