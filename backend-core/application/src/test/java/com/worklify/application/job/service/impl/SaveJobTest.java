package com.worklify.application.job.service.impl;

import com.worklify.application.common.exception.ResourceNotFoundException;
import com.worklify.application.common.security.AccessControlService;
import com.worklify.application.subscription.PlanGuard;
import com.worklify.domain.auth.repository.UserRepository;
import com.worklify.domain.employer.repository.CompanyProfileRepository;
import com.worklify.domain.job.model.JobPosting;
import com.worklify.domain.job.model.JobStatus;
import com.worklify.domain.job.model.SavedJob;
import com.worklify.domain.job.repository.JobPostingRepository;
import com.worklify.domain.job.repository.SavedJobRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Lưu tin: chỉ tin còn nhận hồ sơ và đang hiện công khai; lưu lặp lại (kể cả cùng lúc) không lỗi. */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class SaveJobTest {

    @Mock JobPostingRepository jobPostingRepository;
    @Mock SavedJobRepository savedJobRepository;
    @Mock CompanyProfileRepository companyProfileRepository;
    @Mock UserRepository userRepository;
    @Mock AccessControlService accessControlService;
    @Mock PlanGuard planGuard;
    @InjectMocks JobServiceImpl jobService;

    private void job(JobStatus status, LocalDateTime expiresAt) {
        when(jobPostingRepository.findById(100L)).thenReturn(Optional.of(JobPosting.builder()
                .id(100L).companyId(10L).title("T").status(status).expiresAt(expiresAt).build()));
        when(savedJobRepository.findByCandidateIdAndJobId(7L, 100L)).thenReturn(Optional.empty());
    }

    @Test
    void luuTinDangMoBangInsertIgnore() {
        job(JobStatus.ACTIVE, LocalDateTime.now().plusDays(3));
        jobService.saveJobForCandidate(7L, 100L);
        verify(savedJobRepository).saveIfAbsent(7L, 100L);
        verify(savedJobRepository, never()).save(any());
    }

    @Test
    void khongLuuTinDaHetHanNop() {
        job(JobStatus.ACTIVE, LocalDateTime.now().minusHours(1));
        assertThatThrownBy(() -> jobService.saveJobForCandidate(7L, 100L))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("hết hạn");
        verify(savedJobRepository, never()).saveIfAbsent(anyLong(), anyLong());
    }

    @Test
    void tinCuaCongTyBiAnTra404() {
        job(JobStatus.ACTIVE, LocalDateTime.now().plusDays(3));
        when(companyProfileRepository.isHiddenFromPublic(10L)).thenReturn(true);
        assertThatThrownBy(() -> jobService.saveJobForCandidate(7L, 100L)).isInstanceOf(ResourceNotFoundException.class);
        verify(savedJobRepository, never()).saveIfAbsent(anyLong(), anyLong());
    }

    @Test
    void daLuuRoiThiBoQua() {
        job(JobStatus.CLOSED, LocalDateTime.now().minusDays(1));
        when(savedJobRepository.findByCandidateIdAndJobId(7L, 100L))
                .thenReturn(Optional.of(SavedJob.markAsSaved(7L, 100L)));
        jobService.saveJobForCandidate(7L, 100L); // không ném lỗi dù tin đã đóng
        verify(savedJobRepository, never()).saveIfAbsent(anyLong(), anyLong());
    }
}
