package com.worklify.application.job.service.impl;

import com.worklify.application.common.security.AccessControlService;
import com.worklify.application.subscription.PlanFeature;
import com.worklify.application.subscription.PlanGuard;
import com.worklify.domain.auth.repository.UserRepository;
import com.worklify.domain.employer.model.CompanyProfile;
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

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Gia hạn tin đã quá hạn là mở lại một tin, nên phải còn chỗ trong hạn mức "tin đang mở" của gói. */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class JobDeadlineExtendTest {

    @Mock JobPostingRepository jobPostingRepository;
    @Mock SavedJobRepository savedJobRepository;
    @Mock CompanyProfileRepository companyProfileRepository;
    @Mock UserRepository userRepository;
    @Mock AccessControlService accessControlService;
    @Mock PlanGuard planGuard;
    @InjectMocks JobServiceImpl jobService;

    @BeforeEach
    void setUp() {
        CompanyProfile company = CompanyProfile.builder().id(10L).userId(1L).companyName("C").build();
        when(companyProfileRepository.findById(10L)).thenReturn(Optional.of(company));
        when(jobPostingRepository.countLiveJobsByCompany(eq(10L), any())).thenReturn(2L);
        when(jobPostingRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
    }

    private JobPosting activeJob(LocalDateTime expiresAt) {
        JobPosting job = JobPosting.builder().id(100L).companyId(10L).title("T").status(JobStatus.ACTIVE)
                .createdAt(LocalDateTime.now().minusDays(40)).expiresAt(expiresAt).build();
        when(jobPostingRepository.findById(100L)).thenReturn(Optional.of(job));
        return job;
    }

    @Test
    void tinDaQuaHanPhaiConChoTrongGoi() {
        activeJob(LocalDateTime.now().minusDays(1));
        jobService.extendJobDeadline(10L, 100L, LocalDateTime.now().plusDays(10));
        verify(planGuard).requireRoomFor(1L, PlanFeature.OPEN_JOB_LIMIT, 2L);
    }

    @Test
    void tinConHanThiKhongTinhThem() {
        activeJob(LocalDateTime.now().plusDays(1));
        jobService.extendJobDeadline(10L, 100L, LocalDateTime.now().plusDays(10));
        verify(planGuard, never()).requireRoomFor(anyLong(), any(), anyLong());
    }
}
