package com.worklify.application.jobapplication.service.impl;

import com.worklify.domain.application.model.Application;
import com.worklify.domain.application.model.ApplicationStatus;
import com.worklify.domain.application.repository.ApplicationRepository;
import com.worklify.domain.auth.repository.UserRepository;
import com.worklify.domain.candidate.repository.CandidateProfileRepository;
import com.worklify.domain.candidate.repository.CvDocumentRepository;
import com.worklify.domain.employer.repository.CompanyProfileRepository;
import com.worklify.domain.job.model.JobPosting;
import com.worklify.domain.job.model.JobStatus;
import com.worklify.domain.job.repository.JobPostingRepository;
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

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Hai request đổi trạng thái cùng một đơn: chỉ request ghi được (UPDATE có điều kiện trên trạng thái cũ)
 * mới gửi email; request còn lại nhận 409 thay vì ghi đè và gửi email mâu thuẫn.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ConcurrentStatusUpdateTest {

    @Mock ApplicationRepository applicationRepository;
    @Mock JobPostingRepository jobPostingRepository;
    @Mock CompanyProfileRepository companyProfileRepository;
    @Mock CvDocumentRepository cvDocumentRepository;
    @Mock UserRepository userRepository;
    @Mock CandidateProfileRepository candidateProfileRepository;
    @Mock ApplicationStatusNotifier statusNotifier;
    @Mock com.worklify.domain.interview.repository.InterviewRepository interviewRepository;
    @InjectMocks JobApplicationServiceImpl service;

    @BeforeEach
    void setUp() {
        Application pending = Application.builder().id(55L).candidateId(2L).jobId(100L).cvId(9L)
                .status(ApplicationStatus.PENDING).appliedAt(LocalDateTime.now()).build();
        when(applicationRepository.findById(55L)).thenReturn(Optional.of(pending));
        when(jobPostingRepository.findById(100L)).thenReturn(Optional.of(JobPosting.builder()
                .id(100L).companyId(10L).title("T").status(JobStatus.ACTIVE).build()));
    }

    @Test
    void ghiDuocThiGuiEmail() {
        when(applicationRepository.updateStatusIfCurrent(any(), eq(ApplicationStatus.PENDING))).thenReturn(true);
        service.updateApplicationStatus(10L, 55L, ApplicationStatus.REVIEWED, "ok");
        verify(statusNotifier).notifyCandidate(any(), any(), any());
    }

    @Test
    void daCoNguoiDoiTruocThi409VaKhongGuiEmail() {
        when(applicationRepository.updateStatusIfCurrent(any(), eq(ApplicationStatus.PENDING))).thenReturn(false);
        assertThatThrownBy(() -> service.updateApplicationStatus(10L, 55L, ApplicationStatus.REJECTED, "B"))
                .isInstanceOf(IllegalStateException.class);
        verify(statusNotifier, never()).notifyCandidate(any(), any(), any());
        verify(applicationRepository, never()).save(any());
    }
}
