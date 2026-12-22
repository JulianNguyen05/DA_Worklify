package com.worklify.application.job.service.impl;

import com.worklify.application.common.security.AccessControlService;
import com.worklify.application.job.dto.JobPostingResponse;
import com.worklify.application.subscription.PlanGuard;
import com.worklify.domain.application.repository.ApplicationRepository;
import com.worklify.domain.auth.repository.UserRepository;
import com.worklify.domain.common.DomainPage;
import com.worklify.domain.common.DomainPageable;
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

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Danh sách tin của chủ doanh nghiệp có số đơn từng tin (trước đây cột này luôn hiện 0). */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class CompanyJobApplicationCountTest {

    @Mock JobPostingRepository jobPostingRepository;
    @Mock SavedJobRepository savedJobRepository;
    @Mock CompanyProfileRepository companyProfileRepository;
    @Mock UserRepository userRepository;
    @Mock AccessControlService accessControlService;
    @Mock PlanGuard planGuard;
    @Mock ApplicationRepository applicationRepository;
    @InjectMocks JobServiceImpl jobService;

    private static JobPosting job(long id) {
        return JobPosting.builder().id(id).companyId(10L).title("Tin " + id).status(JobStatus.ACTIVE).build();
    }

    @Test
    void moiTinCoSoDonTinhTheoLo() {
        DomainPageable pageable = mock(DomainPageable.class);
        when(jobPostingRepository.findByCompanyId(eq(10L), any()))
                .thenReturn(new DomainPage<>(List.of(job(1L), job(2L)), 2, 1, 0, 10));
        // Tin 2 chưa có đơn (hoặc chỉ có đơn đã rút) nên không có trong kết quả đếm
        when(applicationRepository.countByJobIds(List.of(1L, 2L))).thenReturn(Map.of(1L, 3L));

        List<JobPostingResponse> content = jobService.getJobsByCompany(10L, pageable).getContent();

        assertThat(content).extracting(JobPostingResponse::getApplicationCount).containsExactly(3L, 0L);
        verify(applicationRepository).countByJobIds(List.of(1L, 2L)); // một truy vấn cho cả trang
    }
}
