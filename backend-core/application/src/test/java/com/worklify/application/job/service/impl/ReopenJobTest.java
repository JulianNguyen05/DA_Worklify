package com.worklify.application.job.service.impl;

import com.worklify.application.common.exception.ForbiddenOperationException;
import com.worklify.application.common.exception.PlanUpgradeRequiredException;
import com.worklify.application.common.security.AccessControlService;
import com.worklify.application.subscription.PlanFeature;
import com.worklify.application.subscription.PlanGuard;
import com.worklify.domain.auth.repository.UserRepository;
import com.worklify.domain.employer.model.CompanyProfile;
import com.worklify.domain.employer.model.VerificationStatus;
import com.worklify.domain.employer.repository.CompanyProfileRepository;
import com.worklify.domain.job.model.JobPosting;
import com.worklify.domain.job.model.JobStatus;
import com.worklify.domain.job.repository.JobPostingRepository;
import com.worklify.domain.job.repository.SavedJobRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** A20: nhà tuyển dụng mở lại tin đã đóng. */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ReopenJobTest {

    static final long COMPANY = 10L, OWNER = 77L, JOB = 5L;

    @Mock JobPostingRepository jobPostingRepository;
    @Mock SavedJobRepository savedJobRepository;
    @Mock CompanyProfileRepository companyProfileRepository;
    @Mock UserRepository userRepository;
    @Mock AccessControlService accessControlService;
    @Mock PlanGuard planGuard;
    @Mock com.worklify.application.jobalert.service.JobAlertService jobAlertService;
    @InjectMocks JobServiceImpl jobService;

    JobPosting closedJob;

    @BeforeEach
    void setUp() {
        closedJob = JobPosting.builder().id(JOB).companyId(COMPANY).title("Java").status(JobStatus.CLOSED)
                .approvedAt(LocalDateTime.now().minusMonths(1)).createdAt(LocalDateTime.now().minusMonths(2)).build();
        when(jobPostingRepository.findById(JOB)).thenReturn(Optional.of(closedJob));
        when(jobPostingRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        givenCompany(VerificationStatus.APPROVED);
        when(companyProfileRepository.isHiddenFromPublic(COMPANY)).thenReturn(false);
        when(jobPostingRepository.countLiveJobsByCompany(eq(COMPANY), any())).thenReturn(2L);
    }

    private void givenCompany(VerificationStatus status) {
        when(companyProfileRepository.findById(COMPANY)).thenReturn(Optional.of(CompanyProfile.builder()
                .id(COMPANY).userId(OWNER).companyName("Cty").verificationStatus(status).build()));
    }

    @Test
    void tinDaDuyetMoLaiThiHienNgay() {
        var res = jobService.reopenJob(COMPANY, JOB, LocalDateTime.now().plusDays(20));
        assertThat(res.getStatus()).isEqualTo(JobStatus.ACTIVE);
        verify(planGuard).requireRoomFor(OWNER, PlanFeature.OPEN_JOB_LIMIT, 2L);
        verify(jobAlertService).jobOpened(JOB);
    }

    @Test
    void tinCanDuyetLaiThiChuaBaoUngVien() {
        closedJob = JobPosting.builder().id(JOB).companyId(COMPANY).title("Java").status(JobStatus.CLOSED)
                .createdAt(LocalDateTime.now().minusMonths(2)).build();
        when(jobPostingRepository.findById(JOB)).thenReturn(Optional.of(closedJob));
        var res = jobService.reopenJob(COMPANY, JOB, LocalDateTime.now().plusDays(20));
        assertThat(res.getStatus()).isEqualTo(JobStatus.PENDING);
        verify(jobAlertService, never()).jobOpened(any());
    }

    @Test
    void hetChoTrongGoiThiKhongMoLaiDuoc() {
        doThrow(new PlanUpgradeRequiredException("hết chỗ", "OPEN_JOB_LIMIT", "PRO"))
                .when(planGuard).requireRoomFor(anyLong(), eq(PlanFeature.OPEN_JOB_LIMIT), anyLong());

        assertThatThrownBy(() -> jobService.reopenJob(COMPANY, JOB, LocalDateTime.now().plusDays(20)))
                .isInstanceOf(PlanUpgradeRequiredException.class);
        assertThat(closedJob.getStatus()).isEqualTo(JobStatus.CLOSED);
        verify(jobPostingRepository, never()).save(any());
    }

    @Test
    void congTyChuaDuocDuyetHoacBiAnThiKhongMoLaiDuoc() {
        givenCompany(VerificationStatus.REJECTED);
        assertThatThrownBy(() -> jobService.reopenJob(COMPANY, JOB, LocalDateTime.now().plusDays(20)))
                .isInstanceOf(ForbiddenOperationException.class);

        givenCompany(VerificationStatus.APPROVED);
        when(companyProfileRepository.isHiddenFromPublic(COMPANY)).thenReturn(true); // chủ doanh nghiệp bị khoá
        assertThatThrownBy(() -> jobService.reopenJob(COMPANY, JOB, LocalDateTime.now().plusDays(20)))
                .isInstanceOf(ForbiddenOperationException.class);
        verify(jobPostingRepository, never()).save(any());
    }

    @Test
    void tinCuaCongTyKhacThi403() {
        assertThatThrownBy(() -> jobService.reopenJob(99L, JOB, LocalDateTime.now().plusDays(20)))
                .isInstanceOf(ForbiddenOperationException.class);
    }
}
