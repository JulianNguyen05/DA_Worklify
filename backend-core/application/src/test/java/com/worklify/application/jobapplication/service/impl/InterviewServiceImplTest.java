package com.worklify.application.jobapplication.service.impl;

import com.worklify.application.common.exception.ForbiddenOperationException;
import com.worklify.application.common.mail.NotificationMailer;
import com.worklify.application.common.port.EmailSenderPort;
import com.worklify.application.jobapplication.dto.ApplicationResponse;
import com.worklify.application.jobapplication.dto.InterviewDto;
import com.worklify.application.jobapplication.dto.InterviewRequest;
import com.worklify.application.jobapplication.dto.InterviewResponseRequest;
import com.worklify.application.jobapplication.service.JobApplicationService;
import com.worklify.application.notification.service.NotificationService;
import com.worklify.domain.application.model.Application;
import com.worklify.domain.application.model.ApplicationStatus;
import com.worklify.domain.application.repository.ApplicationRepository;
import com.worklify.domain.auth.repository.UserRepository;
import com.worklify.domain.employer.model.CompanyProfile;
import com.worklify.domain.employer.repository.CompanyProfileRepository;
import com.worklify.domain.interview.model.Interview;
import com.worklify.domain.interview.model.InterviewMode;
import com.worklify.domain.interview.model.InterviewStatus;
import com.worklify.domain.interview.repository.InterviewRepository;
import com.worklify.domain.job.model.JobPosting;
import com.worklify.domain.job.repository.JobPostingRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class InterviewServiceImplTest {

    static final long COMPANY = 10L, EMPLOYER = 3L, CANDIDATE = 2L, APP = 55L, JOB = 100L;

    private final ApplicationRepository applications = mock(ApplicationRepository.class);
    private final JobPostingRepository jobs = mock(JobPostingRepository.class);
    private final InterviewRepository interviews = mock(InterviewRepository.class);
    private final JobApplicationService applicationService = mock(JobApplicationService.class);
    private final NotificationService notifications = mock(NotificationService.class);
    private final EmailSenderPort mail = mock(EmailSenderPort.class);
    private final CompanyProfileRepository companies = mock(CompanyProfileRepository.class);
    private final InterviewServiceImpl service = new InterviewServiceImpl(applications, jobs, interviews, applicationService,
            new InterviewNotifier(notifications, NotificationMailer.direct(mail), jobs, companies, mock(UserRepository.class)));

    /** Lịch "trong DB"; đơn trả về cho giao diện đọc từ đây. */
    private Interview stored;

    @BeforeEach
    void setUp() {
        when(jobs.findById(JOB)).thenReturn(Optional.of(JobPosting.builder().id(JOB).companyId(COMPANY).title("Java").build()));
        when(companies.findById(COMPANY)).thenReturn(Optional.of(CompanyProfile.builder().id(COMPANY).userId(EMPLOYER).build()));
        when(interviews.findByApplicationId(APP)).thenAnswer(inv -> Optional.ofNullable(stored));
        when(interviews.create(any())).thenAnswer(inv -> stored = inv.getArgument(0));
        when(interviews.updateSchedule(any(), anyInt())).thenReturn(true);
        when(interviews.updateResponse(any(), anyInt())).thenReturn(true);
        when(applications.updateStatusIfCurrent(any(), any())).thenReturn(true);
        when(applicationService.getApplicationById(APP)).thenAnswer(inv -> ApplicationResponse.builder().id(APP).jobId(JOB)
                .candidateId(CANDIDATE).candidateName("Lan").candidateEmail("lan@x.test").jobTitle("Java")
                .interview(InterviewDto.from(stored)).build());
    }

    private Application application(ApplicationStatus status) {
        Application app = Application.builder().id(APP).candidateId(CANDIDATE).jobId(JOB).status(status).build();
        when(applications.findById(APP)).thenReturn(Optional.of(app));
        return app;
    }

    private static InterviewRequest request(LocalDateTime at) {
        InterviewRequest r = new InterviewRequest();
        r.setScheduledAt(at);
        r.setDurationMinutes(60);
        r.setMode(InterviewMode.PHONE);
        return r;
    }

    private static InterviewResponseRequest answer(InterviewResponseRequest.Action action, int revision, String message) {
        InterviewResponseRequest r = new InterviewResponseRequest();
        r.setAction(action);
        r.setRevision(revision);
        r.setMessage(message);
        return r;
    }

    private void existing() {
        LocalDateTime now = LocalDateTime.now();
        stored = Interview.schedule(APP, now.plusDays(3), 60, InterviewMode.PHONE, null, null, now);
    }

    @Test
    void datLichChuyenDonSangMoiPhongVanVaBaoUngVien() {
        Application app = application(ApplicationStatus.REVIEWED);
        service.schedule(COMPANY, APP, request(LocalDateTime.now().plusDays(5)));
        assertThat(app.getStatus()).isEqualTo(ApplicationStatus.INTERVIEW_SCHEDULED);
        verify(applications).updateStatusIfCurrent(app, ApplicationStatus.REVIEWED);
        verify(notifications).notifyUser(eq(CANDIDATE), contains("Mời phỏng vấn"), anyString(), eq("/candidate/applications"));
        verify(mail).send(eq("lan@x.test"), contains("Mời phỏng vấn"), contains("Qua điện thoại"));
    }

    @Test
    void khongDatLichChoDonChuaXemHoacDaCoKetQuaHoacCuaCongTyKhac() {
        for (ApplicationStatus s : new ApplicationStatus[]{ApplicationStatus.PENDING, ApplicationStatus.ACCEPTED,
                ApplicationStatus.REJECTED, ApplicationStatus.WITHDRAWN}) {
            application(s);
            assertThatThrownBy(() -> service.schedule(COMPANY, APP, request(LocalDateTime.now().plusDays(2))))
                    .isInstanceOf(IllegalStateException.class);
        }
        application(ApplicationStatus.REVIEWED);
        assertThatThrownBy(() -> service.schedule(99L, APP, request(LocalDateTime.now().plusDays(2))))
                .isInstanceOf(ForbiddenOperationException.class);
        verifyNoInteractions(notifications, mail);
    }

    @Test
    void ungVienXacNhanThiChiBaoChuong() {
        application(ApplicationStatus.INTERVIEW_SCHEDULED);
        existing();
        service.respond(CANDIDATE, APP, answer(InterviewResponseRequest.Action.CONFIRM, stored.getRevision(), null));
        assertThat(stored.getStatus()).isEqualTo(InterviewStatus.CONFIRMED);
        verify(notifications).notifyUser(eq(EMPLOYER), contains("đã xác nhận"), anyString(), eq("/employer/applications/55"));
        verifyNoInteractions(mail);
    }

    @Test
    void lichVuaDoiThiKhongXacNhanNham() {
        application(ApplicationStatus.INTERVIEW_SCHEDULED);
        existing();
        assertThatThrownBy(() -> service.respond(CANDIDATE, APP,
                answer(InterviewResponseRequest.Action.CONFIRM, stored.getRevision() - 1, null)))
                .isInstanceOf(IllegalStateException.class).hasMessageContaining("vừa được thay đổi");
        verify(interviews, never()).updateResponse(any(), anyInt());
    }

    @Test
    void nguoiKhacKhongTraLoiHoDuoc() {
        application(ApplicationStatus.INTERVIEW_SCHEDULED);
        existing();
        assertThatThrownBy(() -> service.respond(77L, APP,
                answer(InterviewResponseRequest.Action.CONFIRM, stored.getRevision(), null)))
                .isInstanceOf(ForbiddenOperationException.class);
    }

    @Test
    void nhacLichMotLanChoCaHaiBen() {
        existing();
        when(interviews.claimReminder(any(), any())).thenReturn(true, false);
        service.sendReminder(APP);
        service.sendReminder(APP);
        verify(notifications, times(1)).notifyUser(eq(CANDIDATE), contains("Nhắc lịch"), anyString(), anyString());
        verify(notifications, times(1)).notifyUser(eq(EMPLOYER), contains("Nhắc lịch"), contains("chưa xác nhận"), anyString());
        verify(mail, times(1)).send(anyString(), anyString(), anyString());
    }

    @Test
    void gioHienTheoTiengViet() {
        assertThat(InterviewNotifier.format(LocalDateTime.of(2026, 12, 25, 9, 0))).isEqualTo("09:00 Thứ Sáu, 25/12/2026");
    }
}
