package com.worklify.application.job.service.impl;

import com.worklify.application.common.exception.ResourceNotFoundException;
import com.worklify.application.common.security.AccessControlService;
import com.worklify.application.job.dto.JobPostingResponse;
import com.worklify.application.job.dto.SavedJobResponse;
import com.worklify.domain.application.model.Application;
import com.worklify.domain.application.repository.ApplicationRepository;
import com.worklify.domain.auth.model.Role;
import com.worklify.domain.auth.model.User;
import com.worklify.domain.auth.repository.UserRepository;
import com.worklify.domain.common.DomainPage;
import com.worklify.domain.employer.model.CompanyProfile;
import com.worklify.domain.employer.model.VerificationStatus;
import com.worklify.domain.employer.repository.CompanyProfileRepository;
import com.worklify.domain.job.model.JobPosting;
import com.worklify.domain.job.model.JobStatus;
import com.worklify.domain.job.model.SavedJob;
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
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Nội dung tin chưa được duyệt không lộ ra ngoài: trang chi tiết tin và danh sách tin đã lưu dùng chung một luật. */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class JobVisibilityTest {

    private static final String CANDIDATE = "lan@x.test";
    private static final String OWNER = "ntd@x.test";
    private static final LocalDateTime APPROVED_AT = LocalDateTime.now().minusDays(5);

    @Mock JobPostingRepository jobPostingRepository;
    @Mock SavedJobRepository savedJobRepository;
    @Mock CompanyProfileRepository companyProfileRepository;
    @Mock UserRepository userRepository;
    @Mock ApplicationRepository applicationRepository;
    @Mock AccessControlService accessControlService;
    @InjectMocks JobServiceImpl jobService;

    @BeforeEach
    void setUp() {
        when(userRepository.findByEmail(any())).thenReturn(Optional.of(User.builder().id(7L).role(Role.CANDIDATE).build()));
        when(applicationRepository.findLatestByCandidateIdAndJobId(anyLong(), anyLong())).thenReturn(Optional.empty());
        when(accessControlService.ownsJob(100L, OWNER)).thenReturn(true);
        company(VerificationStatus.APPROVED);
    }

    private void company(VerificationStatus status) {
        CompanyProfile company = CompanyProfile.builder().id(10L).companyName("FinNova").verificationStatus(status).build();
        when(companyProfileRepository.findById(10L)).thenReturn(Optional.of(company));
        when(companyProfileRepository.findAllByIds(any())).thenReturn(Map.of(10L, company));
        when(companyProfileRepository.findHiddenFromPublic(any())).thenReturn(Set.of());
    }

    private JobPosting job(JobStatus status, LocalDateTime approvedAt) {
        JobPosting job = JobPosting.builder().id(100L).companyId(10L).title("T").status(status).approvedAt(approvedAt)
                .rejectionReason("Thu phí ứng viên").expiresAt(LocalDateTime.now().plusDays(3)).build();
        when(jobPostingRepository.findById(100L)).thenReturn(Optional.of(job));
        when(jobPostingRepository.findAllByIds(any())).thenReturn(Map.of(100L, job));
        return job;
    }

    private SavedJobResponse saved() {
        SavedJob saved = mock(SavedJob.class);
        when(saved.getJobId()).thenReturn(100L);
        when(savedJobRepository.findByCandidateId(any(), any())).thenReturn(new DomainPage<>(List.of(saved), 1, 1, 0, 10));
        return jobService.getSavedJobsByCandidate(7L, null).getContent().get(0);
    }

    @Test
    void tinDongKhiChuaDuocDuyetChiChuTinXemDuoc() {
        job(JobStatus.CLOSED, null);
        assertThatThrownBy(() -> jobService.getJobForViewer(100L, null)).isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> jobService.getJobForViewer(100L, CANDIDATE)).isInstanceOf(ResourceNotFoundException.class);
        assertThat(jobService.getJobForViewer(100L, OWNER).getRejectionReason()).isEqualTo("Thu phí ứng viên");
    }

    @Test
    void tinDaDuyetRoiDongVanXemDuocNhungKhongLoLyDoTuChoi() {
        job(JobStatus.CLOSED, APPROVED_AT);
        JobPostingResponse response = jobService.getJobForViewer(100L, null);
        assertThat(response.getTitle()).isEqualTo("T");
        assertThat(response.getRejectionReason()).isNull();
    }

    @Test
    void ungVienDaNopVanXemDuocTinDaDong() {
        job(JobStatus.CLOSED, null);
        when(applicationRepository.findLatestByCandidateIdAndJobId(7L, 100L)).thenReturn(Optional.of(mock(Application.class)));
        assertThat(jobService.getJobForViewer(100L, CANDIDATE).getTitle()).isEqualTo("T");
    }

    @Test
    void ungVienDaNopDuocBaoRoKhiTinDangDuyetLai() {
        job(JobStatus.PENDING, null);
        assertThatThrownBy(() -> jobService.getJobForViewer(100L, CANDIDATE)).hasMessage("Không tìm thấy tin tuyển dụng");
        when(applicationRepository.findLatestByCandidateIdAndJobId(7L, 100L)).thenReturn(Optional.of(mock(Application.class)));
        assertThatThrownBy(() -> jobService.getJobForViewer(100L, CANDIDATE))
                .isInstanceOf(ResourceNotFoundException.class).hasMessageContaining("đang cập nhật tin này");
    }

    @Test
    void tinDaLuuDangChoDuyetLaiThiGiauNoiDungNhungVanBoLuuDuoc() {
        job(JobStatus.PENDING, null);
        assertThat(saved().getJob()).isNull();
        assertThat(saved().getJobId()).isEqualTo(100L);

        job(JobStatus.ACTIVE, APPROVED_AT);
        assertThat(saved().getJob().getTitle()).isEqualTo("T");

        when(companyProfileRepository.findHiddenFromPublic(any())).thenReturn(Set.of(10L));
        assertThat(saved().getJob()).isNull();
    }

    @Test
    void baoTrangCongTyTamAnKhiCongTyChoDuyetLai() {
        job(JobStatus.ACTIVE, APPROVED_AT);
        assertThat(jobService.getJobForViewer(100L, null).isCompanyPageAvailable()).isTrue();
        company(VerificationStatus.PENDING);
        assertThat(jobService.getJobForViewer(100L, null).isCompanyPageAvailable()).isFalse();
    }
}
