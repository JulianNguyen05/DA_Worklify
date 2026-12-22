package com.worklify.application.admin.service.impl;

import com.worklify.application.admin.dto.DashboardStatsResponse;
import com.worklify.domain.application.model.ApplicationStatus;
import com.worklify.domain.application.repository.ApplicationRepository;
import com.worklify.domain.auth.model.Role;
import com.worklify.domain.auth.repository.UserRepository;
import com.worklify.domain.employer.model.VerificationStatus;
import com.worklify.domain.employer.repository.CompanyProfileRepository;
import com.worklify.domain.job.model.JobStatus;
import com.worklify.domain.job.repository.JobPostingRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

/** Dashboard admin phải tính từ dữ liệu thật: đếm theo vai trò/trạng thái và gom hoạt động 7 ngày. */
@ExtendWith(MockitoExtension.class)
class AdminDashboardStatsTest {

    @Mock UserRepository userRepository;
    @Mock JobPostingRepository jobPostingRepository;
    @Mock ApplicationRepository applicationRepository;
    @Mock CompanyProfileRepository companyProfileRepository;
    @InjectMocks AdminServiceImpl service;

    @Test
    void tinhSoLieuVaGomHoatDongTheoNgay() {
        LocalDateTime now = LocalDateTime.now();
        when(userRepository.count()).thenReturn(12L);
        when(userRepository.countByRole(Role.CANDIDATE)).thenReturn(8L);
        when(companyProfileRepository.countAll()).thenReturn(3L);
        when(companyProfileRepository.countByVerificationStatus(VerificationStatus.PENDING)).thenReturn(1L);
        when(jobPostingRepository.countByStatus(any())).thenReturn(0L);
        when(jobPostingRepository.countByStatus(JobStatus.ACTIVE)).thenReturn(6L);
        // 1 tin ACTIVE đã quá hạn: không tính là đang mở (trước đây dashboard báo 8 khi trang chủ báo 7)
        when(jobPostingRepository.countActiveExpired(any())).thenReturn(1L);
        when(jobPostingRepository.countPublicOpen(any())).thenReturn(5L);
        when(jobPostingRepository.countByStatus(JobStatus.PENDING)).thenReturn(2L);
        when(applicationRepository.countAll()).thenReturn(17L);
        when(applicationRepository.countByStatus(ApplicationStatus.ACCEPTED)).thenReturn(4L);
        when(jobPostingRepository.findCreatedAtSince(any())).thenReturn(List.of(now, now.minusDays(2)));
        when(applicationRepository.findAppliedAtSince(any())).thenReturn(List.of(now, now, now.minusDays(6)));

        DashboardStatsResponse stats = service.getDashboardStats();

        assertThat(stats.getTotalCandidates()).isEqualTo(8);
        assertThat(stats.getTotalCompanies()).isEqualTo(3);
        assertThat(stats.getPendingCompanies()).isEqualTo(1);
        assertThat(stats.getActiveJobs()).isEqualTo(5);
        assertThat(stats.getPendingJobs()).isEqualTo(2);
        assertThat(stats.getTotalApplications()).isEqualTo(17);
        assertThat(stats.getNewJobsLast7Days()).isEqualTo(2);
        assertThat(stats.getNewApplicationsLast7Days()).isEqualTo(3);

        List<DashboardStatsResponse.DailyActivity> activity = stats.getActivity();
        assertThat(activity).hasSize(7);
        assertThat(activity.get(0).getDate()).isEqualTo(LocalDate.now().minusDays(6));
        assertThat(activity.get(0).getApplications()).isEqualTo(1);
        assertThat(activity.get(6).getDate()).isEqualTo(LocalDate.now());
        assertThat(activity.get(6).getJobs()).isEqualTo(1);
        assertThat(activity.get(6).getApplications()).isEqualTo(2);

        assertThat(stats.getJobDistribution())
                .extracting(DashboardStatsResponse.ChartData::getName)
                .containsExactly("PENDING", "ACTIVE", "EXPIRED", "CLOSED", "REJECTED");
        assertThat(stats.getJobDistribution())
                .filteredOn(d -> d.getName().equals("ACTIVE"))
                .extracting(DashboardStatsResponse.ChartData::getValue)
                .containsExactly(5L);
    }
}
