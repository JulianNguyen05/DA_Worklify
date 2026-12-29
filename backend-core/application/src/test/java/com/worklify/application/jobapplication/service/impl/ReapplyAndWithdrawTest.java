package com.worklify.application.jobapplication.service.impl;

import com.worklify.application.jobapplication.dto.ApplicationRequest;
import com.worklify.domain.application.model.Application;
import com.worklify.domain.application.model.ApplicationStatus;
import com.worklify.domain.application.repository.ApplicationRepository;
import com.worklify.domain.auth.repository.UserRepository;
import com.worklify.domain.candidate.model.CandidateProfile;
import com.worklify.domain.candidate.model.CvDocument;
import com.worklify.domain.candidate.repository.CandidateProfileRepository;
import com.worklify.domain.candidate.repository.CvDocumentRepository;
import com.worklify.domain.employer.repository.CompanyProfileRepository;
import com.worklify.domain.job.model.JobPosting;
import com.worklify.domain.job.model.JobStatus;
import com.worklify.domain.job.repository.JobPostingRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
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
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** A19: rút đơn giữ lại lịch sử (WITHDRAWN), nộp lại sau khi rút / bị từ chối, tối đa 3 lần mỗi tin. */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ReapplyAndWithdrawTest {

    static final long CANDIDATE = 2L, JOB = 100L, CV = 9L, PROFILE = 20L;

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
        when(jobPostingRepository.findById(JOB)).thenReturn(Optional.of(JobPosting.builder()
                .id(JOB).companyId(10L).title("Java").status(JobStatus.ACTIVE)
                .expiresAt(LocalDateTime.now().plusDays(10)).build()));
        when(candidateProfileRepository.findByUserId(CANDIDATE))
                .thenReturn(Optional.of(CandidateProfile.builder().id(PROFILE).build()));
        when(cvDocumentRepository.findById(CV)).thenReturn(Optional.of(CvDocument.builder().id(CV).candidateId(PROFILE).build()));
        when(applicationRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
    }

    private Application previous(ApplicationStatus status, int attempt) {
        return Application.builder().id(50L + attempt).candidateId(CANDIDATE).jobId(JOB).cvId(CV)
                .status(status).attemptNo(attempt).appliedAt(LocalDateTime.now()).build();
    }

    private ApplicationRequest request() {
        ApplicationRequest r = new ApplicationRequest();
        r.setJobId(JOB);
        r.setCvId(CV);
        return r;
    }

    @Test
    void nopLanDauLaLanThu1() {
        when(applicationRepository.findLatestByCandidateIdAndJobId(CANDIDATE, JOB)).thenReturn(Optional.empty());
        when(applicationRepository.countByCandidateIdAndJobId(CANDIDATE, JOB)).thenReturn(0);

        assertThat(service.applyJob(CANDIDATE, request()).getAttemptNo()).isEqualTo(1);
    }

    @Test
    void khoaTinTruocKhiDocTrangThaiNenTinVuaDongKhongNhanDon() {
        service.applyJob(CANDIDATE, request());
        var order = org.mockito.Mockito.inOrder(jobPostingRepository, applicationRepository);
        order.verify(jobPostingRepository).lockById(JOB);
        order.verify(jobPostingRepository).findById(JOB);
        order.verify(applicationRepository).save(any());
    }

    @Test
    void donGanNhatConDangXuLyThiKhongNopLaiDuoc() {
        when(applicationRepository.findLatestByCandidateIdAndJobId(CANDIDATE, JOB))
                .thenReturn(Optional.of(previous(ApplicationStatus.REVIEWED, 1)));

        assertThatThrownBy(() -> service.applyJob(CANDIDATE, request()))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("đã ứng tuyển tin này rồi");
        verify(applicationRepository, never()).save(any());
    }

    @Test
    void daRutHoacBiTuChoiThiNopLaiThanhDonMoi() {
        when(applicationRepository.findLatestByCandidateIdAndJobId(CANDIDATE, JOB))
                .thenReturn(Optional.of(previous(ApplicationStatus.REJECTED, 1)));
        when(applicationRepository.countByCandidateIdAndJobId(CANDIDATE, JOB)).thenReturn(1);

        service.applyJob(CANDIDATE, request());

        ArgumentCaptor<Application> saved = ArgumentCaptor.forClass(Application.class);
        verify(applicationRepository).save(saved.capture());
        assertThat(saved.getValue().getId()).isNull(); // dòng mới, đơn cũ giữ nguyên
        assertThat(saved.getValue().getAttemptNo()).isEqualTo(2);
        assertThat(saved.getValue().getStatus()).isEqualTo(ApplicationStatus.PENDING);
    }

    @Test
    void quaBaLanThi409() {
        when(applicationRepository.findLatestByCandidateIdAndJobId(CANDIDATE, JOB))
                .thenReturn(Optional.of(previous(ApplicationStatus.WITHDRAWN, 3)));
        when(applicationRepository.countByCandidateIdAndJobId(CANDIDATE, JOB)).thenReturn(3);

        assertThatThrownBy(() -> service.applyJob(CANDIDATE, request()))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("3 lần");
        verify(applicationRepository, never()).save(any());
    }

    @Test
    void rutDonKhongXoaMaChuyenSangWithdrawn() {
        when(applicationRepository.findById(51L)).thenReturn(Optional.of(previous(ApplicationStatus.PENDING, 1)));
        when(applicationRepository.withdrawIfPending(eq(51L), any())).thenReturn(true);

        service.withdrawApplication(CANDIDATE, 51L);

        verify(applicationRepository).withdrawIfPending(eq(51L), any());
    }

    @Test
    void nhaTuyenDungVuaXemCungLucThiKhongRutDuoc() {
        when(applicationRepository.findById(51L)).thenReturn(Optional.of(previous(ApplicationStatus.PENDING, 1)));
        when(applicationRepository.withdrawIfPending(eq(51L), any())).thenReturn(false);

        assertThatThrownBy(() -> service.withdrawApplication(CANDIDATE, 51L))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void donDaXemXetThiKhongRutDuoc() {
        when(applicationRepository.findById(51L)).thenReturn(Optional.of(previous(ApplicationStatus.REVIEWED, 1)));

        assertThatThrownBy(() -> service.withdrawApplication(CANDIDATE, 51L))
                .isInstanceOf(IllegalStateException.class);
        verify(applicationRepository, never()).withdrawIfPending(any(), any());
    }
}
