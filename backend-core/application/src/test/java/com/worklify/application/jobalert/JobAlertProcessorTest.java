package com.worklify.application.jobalert;

import com.worklify.application.candidate.dto.CandidateProfileFullResponse;
import com.worklify.application.candidate.dto.CandidateProfileResponse;
import com.worklify.application.candidate.service.CandidateService;
import com.worklify.application.common.exception.AiServiceException;
import com.worklify.application.jobalert.service.impl.JobAlertDelivery;
import com.worklify.application.jobalert.service.impl.JobAlertProcessor;
import com.worklify.application.matching.dto.CvJdBatchRequest;
import com.worklify.application.matching.dto.CvJdScoreResponse;
import com.worklify.application.matching.port.CvJdScoringPort;
import com.worklify.domain.employer.repository.CompanyProfileRepository;
import com.worklify.domain.job.model.JobPosting;
import com.worklify.domain.job.model.JobStatus;
import com.worklify.domain.job.repository.JobPostingRepository;
import com.worklify.domain.jobalert.model.JobAlertSettings;
import com.worklify.domain.jobalert.model.QueuedJob;
import com.worklify.domain.jobalert.repository.JobAlertRepository;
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
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class JobAlertProcessorTest {

    private static final long JOB = 5L, COMPANY = 10L;

    @Mock JobAlertRepository repository;
    @Mock JobPostingRepository jobs;
    @Mock CompanyProfileRepository companies;
    @Mock CandidateService candidateService;
    @Mock CvJdScoringPort scoring;
    @Mock JobAlertDelivery delivery;
    @InjectMocks JobAlertProcessor processor;

    @BeforeEach
    void setUp() {
        givenJob(JobStatus.ACTIVE);
        givenQueued(1, LocalDateTime.now());
        when(companies.findById(COMPANY)).thenReturn(Optional.empty());
        when(repository.findCandidateIdsToScore(eq(JOB), eq(0L), anyInt())).thenReturn(List.of(1L, 2L, 3L));
        when(candidateService.getProfilesForMatching(any())).thenReturn(Map.of(
                1L, profile("Java Spring"), 2L, profile(null), 3L, profile("Python")));
        when(repository.getSettings(List.of(1L, 3L))).thenReturn(Map.of(
                1L, JobAlertSettings.defaults(1L), 3L, new JobAlertSettings(3L, true, true, 50)));
    }

    private void givenJob(JobStatus status) {
        when(jobs.findById(JOB)).thenReturn(Optional.of(JobPosting.builder().id(JOB).companyId(COMPANY).title("Java Dev")
                .status(status).expiresAt(LocalDateTime.now().plusDays(5)).build()));
    }

    private QueuedJob givenQueued(int attempts, LocalDateTime requestedAt) {
        QueuedJob queued = new QueuedJob(JOB, 1, attempts, requestedAt);
        when(repository.findDueJobIds(any(), anyInt())).thenReturn(List.of(JOB));
        when(repository.claim(eq(JOB), any(), any())).thenReturn(Optional.of(queued));
        return queued;
    }

    private static CandidateProfileFullResponse profile(String summary) {
        return CandidateProfileFullResponse.builder()
                .profile(CandidateProfileResponse.builder().summary(summary).build()).build();
    }

    private static CvJdScoreResponse score(double value) {
        return CvJdScoreResponse.builder().score(value).missingSkills(List.of()).build();
    }

    /** Điểm phải ghép đúng người khi có hồ sơ trống bị bỏ qua, và so với mức riêng của từng người. */
    @Test
    @SuppressWarnings("unchecked")
    void alertsOnlyCandidatesReachingTheirOwnThreshold() {
        when(scoring.scoreBatch(any())).thenReturn(List.of(score(74.9), score(60)));

        processor.processDueJobs();

        ArgumentCaptor<CvJdBatchRequest> request = ArgumentCaptor.forClass(CvJdBatchRequest.class);
        verify(scoring).scoreBatch(request.capture());
        assertThat(request.getValue().getCvs()).hasSize(2);
        ArgumentCaptor<Map<Long, CvJdScoreResponse>> matches = ArgumentCaptor.forClass(Map.class);
        verify(delivery).alert(any(), any(), matches.capture());
        assertThat(matches.getValue()).containsOnlyKeys(3L);
        verify(repository).findCandidateIdsToScore(eq(JOB), eq(3L), anyInt()); // nhóm kế tiếp bắt đầu sau người cuối
        verify(repository).finish(any());
    }

    @Test
    void closedOrHiddenJobIsDroppedWithoutScoring() {
        givenJob(JobStatus.CLOSED);
        processor.processDueJobs();

        givenJob(JobStatus.ACTIVE);
        when(companies.isHiddenFromPublic(COMPANY)).thenReturn(true);
        processor.processDueJobs();

        verifyNoInteractions(scoring, delivery);
        verify(repository, org.mockito.Mockito.times(2)).finish(any());
    }

    @Test
    void mlFailureIsRetriedLaterThenGivenUpAfterADay() {
        when(scoring.scoreBatch(any())).thenThrow(new AiServiceException("tắt"));
        QueuedJob queued = givenQueued(3, LocalDateTime.now().minusMinutes(10));

        processor.processDueJobs();

        ArgumentCaptor<LocalDateTime> at = ArgumentCaptor.forClass(LocalDateTime.class);
        verify(repository).retryAt(eq(queued), at.capture());
        assertThat(at.getValue()).isBetween(LocalDateTime.now().plusMinutes(7), LocalDateTime.now().plusMinutes(9));
        verify(repository, never()).finish(any());

        QueuedJob old = givenQueued(30, LocalDateTime.now().minusHours(25));
        processor.processDueJobs();
        verify(repository).finish(old);
    }

    @Test
    void jobClaimedByAnotherRoundIsSkipped() {
        when(repository.claim(anyLong(), any(), any())).thenReturn(Optional.empty());
        processor.processDueJobs();
        verifyNoInteractions(scoring, delivery);
    }
}
