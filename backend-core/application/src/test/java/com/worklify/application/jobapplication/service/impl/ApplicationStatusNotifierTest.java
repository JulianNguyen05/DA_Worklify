package com.worklify.application.jobapplication.service.impl;

import com.worklify.application.common.exception.EmailDeliveryException;
import com.worklify.application.common.port.EmailSenderPort;
import com.worklify.domain.application.model.Application;
import com.worklify.domain.application.model.ApplicationStatus;
import com.worklify.domain.auth.model.User;
import com.worklify.domain.auth.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class ApplicationStatusNotifierTest {

    private final UserRepository users = mock(UserRepository.class);
    private final EmailSenderPort mail = mock(EmailSenderPort.class);
    private final com.worklify.application.notification.service.NotificationService notifications =
            mock(com.worklify.application.notification.service.NotificationService.class);
    private final com.worklify.domain.employer.repository.CompanyProfileRepository companies =
            mock(com.worklify.domain.employer.repository.CompanyProfileRepository.class);
    private final ApplicationStatusNotifier notifier =
            new ApplicationStatusNotifier(users, com.worklify.application.common.mail.NotificationMailer.direct(mail),
                    notifications, companies);

    private Application interviewWithNote() {
        Application app = Application.createNew(10L, 20L, 7L, null, 1);
        app.updateStatus(ApplicationStatus.REVIEWED, null);
        app.updateStatus(ApplicationStatus.INTERVIEW_SCHEDULED, "Phỏng vấn 9h sáng thứ Hai tại văn phòng.");
        return app;
    }

    private void candidateHasEmail(String email) {
        User user = mock(User.class, RETURNS_DEEP_STUBS);
        when(user.getEmail().value()).thenReturn(email);
        when(users.findById(7L)).thenReturn(Optional.of(user));
    }

    @Test
    void emailContainsStatusJobAndEmployerNote() {
        candidateHasEmail("lan@example.test");
        notifier.notifyCandidate(interviewWithNote(), "Java Developer", "Công ty A");

        ArgumentCaptor<String> subject = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<String> body = ArgumentCaptor.forClass(String.class);
        verify(mail).send(eq("lan@example.test"), subject.capture(), body.capture());
        assertThat(subject.getValue()).contains("Java Developer").contains("được mời phỏng vấn");
        assertThat(body.getValue()).contains("Công ty A").contains("Phỏng vấn 9h sáng thứ Hai")
                .contains("/candidate/applications");
    }

    @Test
    void bellNotificationIsCreatedEvenWithoutEmail() {
        when(users.findById(7L)).thenReturn(Optional.empty());
        notifier.notifyCandidate(interviewWithNote(), "Java Developer", "Công ty A");
        verify(notifications).notifyUser(7L, "Hồ sơ \"Java Developer\" được mời phỏng vấn",
                "Lời nhắn: Phỏng vấn 9h sáng thứ Hai tại văn phòng.", "/candidate/applications");
        verifyNoInteractions(mail);
    }

    @Test
    void newApplicationNotifiesCompanyOwnerWithoutEmail() {
        when(companies.findById(3L)).thenReturn(Optional.of(
                com.worklify.domain.employer.model.CompanyProfile.builder().id(3L).userId(99L).build()));
        Application app = Application.builder().id(55L).candidateId(7L).jobId(10L).build();
        notifier.notifyEmployer(app, com.worklify.domain.job.model.JobPosting.builder()
                .id(10L).companyId(3L).title("Java Developer").build(), "Lan");
        verify(notifications).notifyUser(99L, "Hồ sơ mới cho tin \"Java Developer\"",
                "Lan vừa ứng tuyển.", "/employer/applications/55");
        verifyNoInteractions(mail);
    }

    @Test
    void smtpFailureDoesNotBreakStatusUpdate() {
        candidateHasEmail("lan@example.test");
        doThrow(new EmailDeliveryException("down", null)).when(mail).send(anyString(), anyString(), anyString());
        assertThatCode(() -> notifier.notifyCandidate(interviewWithNote(), "Java Developer", null))
                .doesNotThrowAnyException();
    }

    @Test
    void noEmailWhenCandidateMissing() {
        when(users.findById(7L)).thenReturn(Optional.empty());
        notifier.notifyCandidate(interviewWithNote(), "Java Developer", null);
        verifyNoInteractions(mail);
    }
}
