package com.worklify.application.job.service.impl;

import com.worklify.application.admin.service.impl.AdminServiceImpl;
import com.worklify.application.common.exception.ForbiddenOperationException;
import com.worklify.application.common.security.AccessControlService;
import com.worklify.application.job.dto.JobPostingRequest;
import com.worklify.application.subscription.PlanGuard;
import com.worklify.domain.admin.repository.SystemLogRepository;
import com.worklify.domain.auth.repository.UserRepository;
import com.worklify.domain.employer.model.CompanyProfile;
import com.worklify.domain.employer.model.VerificationStatus;
import com.worklify.domain.employer.repository.CompanyProfileRepository;
import com.worklify.domain.job.model.JobPosting;
import com.worklify.domain.job.model.JobStatus;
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

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Công ty bị admin từ chối: tin bị ẩn công khai (truy vấn), không sửa / gia hạn được và admin không duyệt được tin
 * cho tới khi công ty được duyệt lại. Trước đây NTD bị từ chối vẫn tuyển bằng các tin cũ.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class RejectedCompanyJobTest {

    @Mock JobPostingRepository jobPostingRepository;
    @Mock SavedJobRepository savedJobRepository;
    @Mock CompanyProfileRepository companyProfileRepository;
    @Mock UserRepository userRepository;
    @Mock AccessControlService accessControlService;
    @Mock PlanGuard planGuard;
    @InjectMocks JobServiceImpl jobService;

    private JobPosting job(JobStatus status) {
        JobPosting job = JobPosting.builder().id(100L).companyId(10L).title("T").status(status)
                .createdAt(LocalDateTime.now().minusDays(5)).expiresAt(LocalDateTime.now().plusDays(5)).build();
        when(jobPostingRepository.findById(100L)).thenReturn(Optional.of(job));
        when(jobPostingRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        return job;
    }

    private void company(VerificationStatus status) {
        when(companyProfileRepository.findById(10L)).thenReturn(Optional.of(CompanyProfile.builder()
                .id(10L).userId(1L).companyName("C").verificationStatus(status).build()));
    }

    private JobPostingRequest request() {
        JobPostingRequest r = new JobPostingRequest();
        r.setTitle("Tin mới");
        r.setDescription("Mô tả");
        r.setRequirements("Yêu cầu");
        r.setLocation("Hà Nội");
        r.setWorkType("FULL_TIME");
        r.setExpiresAt(LocalDateTime.now().plusDays(10));
        return r;
    }

    @Test
    void congTyBiTuChoiKhongSuaDuocTin() {
        job(JobStatus.ACTIVE);
        company(VerificationStatus.REJECTED);
        assertThatThrownBy(() -> jobService.updateJobPosting(10L, 100L, request()))
                .isInstanceOf(ForbiddenOperationException.class);
        verify(jobPostingRepository, never()).save(any());
    }

    @Test
    void congTyBiTuChoiKhongGiaHanDuocTin() {
        job(JobStatus.ACTIVE);
        company(VerificationStatus.REJECTED);
        assertThatThrownBy(() -> jobService.extendJobDeadline(10L, 100L, LocalDateTime.now().plusDays(20)))
                .isInstanceOf(ForbiddenOperationException.class);
    }

    @Test
    void congTyDangChoDuyetLaiVanSuaDuocTin() {
        JobPosting job = job(JobStatus.ACTIVE);
        company(VerificationStatus.PENDING);
        jobService.updateJobPosting(10L, 100L, request());
        assertThat(job.getStatus()).isEqualTo(JobStatus.PENDING);
    }

    /** Tin chờ duyệt đã quá hạn không còn được đếm, nên sửa lại với hạn mới phải còn chỗ trong gói. */
    @Test
    void suaTinChoDuyetDaQuaHanPhaiConChoTrongGoi() {
        when(jobPostingRepository.findById(100L)).thenReturn(Optional.of(JobPosting.builder().id(100L).companyId(10L)
                .title("T").status(JobStatus.PENDING).expiresAt(LocalDateTime.now().minusDays(1)).build()));
        company(VerificationStatus.APPROVED);
        org.mockito.Mockito.doThrow(new IllegalStateException("hết chỗ")).when(planGuard)
                .requireRoomFor(any(), any(), org.mockito.ArgumentMatchers.anyLong());

        assertThatThrownBy(() -> jobService.updateJobPosting(10L, 100L, request())).hasMessage("hết chỗ");
        verify(jobPostingRepository, never()).save(any());
    }

    @Test
    void suaTinChoDuyetConHanKhongTinhThemCho() {
        job(JobStatus.PENDING);
        company(VerificationStatus.APPROVED);
        jobService.updateJobPosting(10L, 100L, request());
        verify(planGuard, never()).requireRoomFor(any(), any(), org.mockito.ArgumentMatchers.anyLong());
    }

    @Test
    void tinCuaCongTyBiTuChoiKhongHienVoiNguoiNgoai() {
        job(JobStatus.ACTIVE);
        when(companyProfileRepository.isHiddenFromPublic(10L)).thenReturn(true);
        assertThatThrownBy(() -> jobService.getJobForViewer(100L, null))
                .isInstanceOf(com.worklify.application.common.exception.ResourceNotFoundException.class);
    }

    @ExtendWith(MockitoExtension.class)
    @MockitoSettings(strictness = Strictness.LENIENT)
    @org.junit.jupiter.api.Nested
    class AdminDuyetTin {
        @Mock JobPostingRepository jobs;
        @Mock CompanyProfileRepository companies;
        @Mock SystemLogRepository logs;
        @Mock com.worklify.application.jobalert.service.JobAlertService jobAlerts;
        @InjectMocks AdminServiceImpl adminService;

        /** NTD sửa tin sau khi admin mở trang: duyệt theo bản đã xem phải bị chặn. */
        @Test
        void khongDuyetNoiDungAdminChuaXem() {
            JobPosting pending = JobPosting.builder().id(100L).companyId(10L).title("Bản đã xem").status(JobStatus.PENDING)
                    .createdAt(LocalDateTime.now()).expiresAt(LocalDateTime.now().plusDays(5)).build();
            when(jobs.findById(100L)).thenReturn(Optional.of(pending));
            when(companies.findById(10L)).thenReturn(Optional.empty());
            when(jobs.findByStatus(any(), any())).thenReturn(new com.worklify.domain.common.DomainPage<>(
                    java.util.List.of(pending), 1, 1, 0, 10));
            String seen = adminService.getJobsByStatus(JobStatus.PENDING, null).getContent().get(0).getContentVersion();

            pending.updateDetails("Bản mới sửa", "MT", "YC", null, null, null, "Hà Nội", "FULL_TIME",
                    LocalDateTime.now().plusDays(5));
            assertThatThrownBy(() -> adminService.moderateJob(7L, 100L, true, null, seen))
                    .isInstanceOf(IllegalStateException.class).hasMessageContaining("vừa sửa");
            assertThat(pending.getStatus()).isEqualTo(JobStatus.PENDING);
            verify(jobs, never()).save(any());
        }

        /** Duyệt thì đưa tin vào hàng chờ báo việc hợp, từ chối thì không. */
        @Test
        void chiBaoViecHopKhiTinDuocDuyet() {
            when(companies.findById(10L)).thenReturn(Optional.empty());
            for (boolean approve : new boolean[]{false, true}) {
                when(jobs.findById(100L)).thenReturn(Optional.of(JobPosting.builder().id(100L).companyId(10L).title("T")
                        .status(JobStatus.PENDING).createdAt(LocalDateTime.now())
                        .expiresAt(LocalDateTime.now().plusDays(5)).build()));
                adminService.moderateJob(7L, 100L, approve, "Thiếu mức lương", null);
                verify(jobAlerts, org.mockito.Mockito.times(approve ? 1 : 0)).jobOpened(100L);
            }
        }

        @Test
        void khongDuyetTinCuaCongTyBiTuChoi() {
            JobPosting pending = JobPosting.builder().id(100L).companyId(10L).title("T").status(JobStatus.PENDING)
                    .createdAt(LocalDateTime.now()).expiresAt(LocalDateTime.now().plusDays(5)).build();
            when(jobs.findById(100L)).thenReturn(Optional.of(pending));
            when(companies.findById(10L)).thenReturn(Optional.of(CompanyProfile.builder()
                    .id(10L).userId(1L).companyName("C").verificationStatus(VerificationStatus.REJECTED).build()));

            assertThatThrownBy(() -> adminService.moderateJob(7L, 100L, true, null, null))
                    .isInstanceOf(IllegalStateException.class);
            assertThat(pending.getStatus()).isEqualTo(JobStatus.PENDING);
            verify(jobs, never()).save(any());
        }
    }
}
