package com.worklify.application.matching;

import com.worklify.application.candidate.dto.CandidateProfileFullResponse;
import com.worklify.application.candidate.dto.CandidateProfileResponse;
import com.worklify.application.candidate.service.CandidateService;
import com.worklify.application.job.dto.JobPostingResponse;
import com.worklify.application.job.service.JobService;
import com.worklify.application.matching.dto.SkillMapScore;
import com.worklify.application.matching.dto.SkillMapScoreRequest;
import com.worklify.application.matching.port.CvJdScoringPort;
import com.worklify.application.matching.service.impl.JobListMatchingServiceImpl;
import com.worklify.application.matching.service.impl.JobScoreCache;
import com.worklify.domain.auth.model.User;
import com.worklify.domain.auth.repository.UserRepository;
import com.worklify.domain.common.DomainPage;
import com.worklify.domain.job.model.JobPosting;
import com.worklify.domain.job.model.JobSearchFilter;
import com.worklify.domain.job.repository.JobPostingRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.LongStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class JobListMatchingServiceTest {

    private static final String ME = "lan@x.test";
    private static final JobSearchFilter ALL = new JobSearchFilter(null, null, null, null, null);

    private final UserRepository users = mock(UserRepository.class);
    private final CandidateService candidates = mock(CandidateService.class);
    private final JobPostingRepository jobs = mock(JobPostingRepository.class);
    private final JobService jobService = mock(JobService.class);
    private final CvJdScoringPort scoring = mock(CvJdScoringPort.class);
    private final JobListMatchingServiceImpl service =
            new JobListMatchingServiceImpl(users, candidates, jobs, jobService, scoring, new JobScoreCache());

    @BeforeEach
    void setUp() {
        when(users.findByEmail(ME)).thenReturn(Optional.of(User.builder().id(7L).build()));
        profile("Java Spring");
        // 3 tin mới nhất trước: 1, 2, 3; điểm theo tiêu đề "Tin <id>"
        when(jobs.searchOpenJobs(any(), any(), any())).thenReturn(new DomainPage<>(
                LongStream.rangeClosed(1, 3).mapToObj(i -> JobPosting.builder().id(i).title("Tin " + i).build()).toList(), 9, 1, 0, 200));
        Map<Character, Double> byTitle = Map.of('1', 20.0, '2', 80.0, '3', 80.0);
        when(scoring.scoreSkillMap(any())).thenAnswer(inv -> ((SkillMapScoreRequest) inv.getArgument(0)).getJds().stream()
                .map(jd -> SkillMapScore.builder().score(byTitle.get(jd.getText().replaceAll("\\D", "").charAt(0))).build()).toList());
        when(jobService.toResponses(any())).thenAnswer(inv -> ((List<JobPosting>) inv.getArgument(0)).stream()
                .map(j -> JobPostingResponse.builder().id(j.getId()).build()).toList());
    }

    private void profile(String summary) {
        when(candidates.getFullProfile(7L)).thenReturn(CandidateProfileFullResponse.builder()
                .profile(CandidateProfileResponse.builder().summary(summary).build()).build());
    }

    @Test
    void ranksByScoreThenNewestAndPages() {
        var first = service.searchByScore(ME, ALL, 0, 2);
        assertThat(first.jobs().getContent()).extracting(JobPostingResponse::getId).containsExactly(2L, 3L);
        assertThat(first.jobs().getTotalPages()).isEqualTo(2);
        assertThat(first.scores()).isEqualTo(Map.of(2L, 80.0, 3L, 80.0));
        assertThat(first.totalFound()).isEqualTo(9);
        assertThat(service.searchByScore(ME, ALL, 1, 2).jobs().getContent())
                .extracting(JobPostingResponse::getId).containsExactly(1L);
        assertThat(service.searchByScore(ME, ALL, 9, 2).jobs().getContent()).isEmpty();
        verify(scoring, times(1)).scoreSkillMap(any()); // lật trang không chấm lại
    }

    @Test
    void changedProfileIsScoredAgain() {
        service.scorePage(ME, ALL, 0, 10);
        service.scorePage(ME, ALL, 0, 10);
        verify(scoring, times(1)).scoreSkillMap(any());
        profile("Python");
        service.scorePage(ME, ALL, 0, 10);
        verify(scoring, times(2)).scoreSkillMap(any());
    }

    @Test
    void emptyProfileHasNoScores() {
        profile(null);
        assertThat(service.scorePage(ME, ALL, 0, 10).profileReady()).isFalse();
        assertThatThrownBy(() -> service.searchByScore(ME, ALL, 0, 10)).isInstanceOf(IllegalArgumentException.class);
        verifyNoInteractions(scoring);
    }
}
