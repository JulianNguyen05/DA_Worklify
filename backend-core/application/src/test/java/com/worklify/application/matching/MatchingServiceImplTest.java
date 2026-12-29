package com.worklify.application.matching;

import com.worklify.application.candidate.dto.CandidateProfileFullResponse;
import com.worklify.application.candidate.dto.CandidateProfileResponse;
import com.worklify.application.candidate.service.CandidateService;
import com.worklify.application.common.exception.ResourceNotFoundException;
import com.worklify.application.matching.dto.ApplicationMatchResponse;
import com.worklify.application.matching.dto.CvJdScoreResponse;
import com.worklify.application.matching.dto.SkillMapResponse;
import com.worklify.application.matching.dto.SkillMapScore;
import com.worklify.application.matching.port.CvAdvicePort;
import com.worklify.application.matching.port.CvJdScoringPort;
import com.worklify.application.matching.service.impl.MatchingServiceImpl;
import com.worklify.application.subscription.PlanGuard;
import com.worklify.domain.application.model.Application;
import com.worklify.domain.application.repository.ApplicationRepository;
import com.worklify.domain.auth.model.User;
import com.worklify.domain.auth.repository.UserRepository;
import com.worklify.domain.common.DomainPage;
import com.worklify.domain.employer.model.CompanyProfile;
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
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class MatchingServiceImplTest {

    @Mock CandidateService candidateService;
    @Mock CvAdvicePort cvAdvicePort;
    @Mock JobPostingRepository jobPostingRepository;
    @Mock ApplicationRepository applicationRepository;
    @Mock CompanyProfileRepository companyProfileRepository;
    @Mock UserRepository userRepository;
    @Mock CvJdScoringPort cvJdScoringPort;
    @Mock PlanGuard planGuard;
    @Mock com.worklify.domain.candidate.repository.CvDocumentRepository cvDocumentRepository;
    @org.mockito.Spy com.worklify.application.matching.service.impl.JobScoreCache jobScoreCache;
    @InjectMocks MatchingServiceImpl service;

    @BeforeEach
    void setUp() {
        givenUser("cand@x.test", 3L);
        givenUser("emp@x.test", 1L);
        when(companyProfileRepository.findByUserId(1L))
                .thenReturn(Optional.of(CompanyProfile.builder().id(10L).userId(1L).companyName("C").build()));
    }

    private void givenUser(String email, Long id) {
        User user = mock(User.class);
        when(user.getId()).thenReturn(id);
        when(userRepository.findByEmail(email)).thenReturn(Optional.of(user));
    }

    private void givenJob(Long id, JobStatus status) {
        when(jobPostingRepository.findById(id)).thenReturn(Optional.of(JobPosting.builder().id(id).companyId(10L)
                .title("Java Developer").description("Spring Boot").requirements("Java").status(status)
                .createdAt(LocalDateTime.now()).expiresAt(LocalDateTime.now().plusDays(10)).build()));
    }

    @Test
    void ungVienKhongChamDiemHayNhoAiGoiYTrenTinChuaCongKhai() {
        givenJob(35L, JobStatus.PENDING);
        assertThatThrownBy(() -> service.scoreCandidateForJob("cand@x.test", 35L))
                .isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> service.adviseCandidateForJob("cand@x.test", 35L))
                .isInstanceOf(ResourceNotFoundException.class);

        // Tin đóng khi chưa được duyệt cũng vậy
        givenJob(37L, JobStatus.CLOSED);
        assertThatThrownBy(() -> service.scoreCandidateForJob("cand@x.test", 37L))
                .isInstanceOf(ResourceNotFoundException.class);

        // Tin của nhà tuyển dụng bị khoá cũng ẩn như ở trang chi tiết
        givenJob(36L, JobStatus.ACTIVE);
        when(companyProfileRepository.isHiddenFromPublic(10L)).thenReturn(true);
        assertThatThrownBy(() -> service.scoreCandidateForJob("cand@x.test", 36L))
                .isInstanceOf(ResourceNotFoundException.class);
        verifyNoInteractions(cvJdScoringPort, cvAdvicePort);
    }

    @Test
    void banDoKyNangGhepDiemVoiDungTinVaCongTy() {
        when(candidateService.getFullProfile(3L)).thenReturn(CandidateProfileFullResponse.builder()
                .profile(CandidateProfileResponse.builder().headline("Java Developer").build()).build());
        JobPosting java = JobPosting.builder().id(1L).companyId(10L).title("Java").description("Spring Boot").build();
        JobPosting data = JobPosting.builder().id(2L).companyId(11L).title("Data").description("Python").build();
        when(jobPostingRepository.searchOpenJobs(any(), any(), any())).thenReturn(new DomainPage<>(List.of(java, data), 250, 3, 0, 100));
        when(companyProfileRepository.findAllByIds(any()))
                .thenReturn(Map.of(10L, CompanyProfile.builder().id(10L).companyName("FinNova").build()));
        when(cvJdScoringPort.scoreSkillMap(any())).thenReturn(List.of(
                SkillMapScore.builder().score(80).build(), SkillMapScore.builder().score(20).build()));

        SkillMapResponse map = service.getSkillMap("cand@x.test");

        assertThat(map.getTotalOpenJobs()).isEqualTo(250);
        assertThat(map.getJobs()).extracting(SkillMapResponse.Job::getId).containsExactly(1L, 2L);
        assertThat(map.getJobs()).extracting(j -> j.getMatch().getScore()).containsExactly(80.0, 20.0);
        // Thiếu hồ sơ công ty thì bỏ trống tên, không làm hỏng cả trang
        assertThat(map.getJobs()).extracting(SkillMapResponse.Job::getCompanyName).containsExactly("FinNova", null);

        // Mở lại trang khi hồ sơ và tin không đổi: không chấm lại
        assertThat(service.getSkillMap("cand@x.test").getJobs()).isEqualTo(map.getJobs());
        verify(cvJdScoringPort, times(1)).scoreSkillMap(any());
        verify(jobPostingRepository, never()).findById(anyLong());
        verifyNoInteractions(planGuard);
    }

    @Test
    void banDoKyNangCanHoSoCoNoiDungVaCoTinDangMo() {
        when(candidateService.getFullProfile(3L)).thenReturn(CandidateProfileFullResponse.builder().build());
        assertThatThrownBy(() -> service.getSkillMap("cand@x.test")).isInstanceOf(IllegalArgumentException.class);

        when(candidateService.getFullProfile(3L)).thenReturn(CandidateProfileFullResponse.builder()
                .profile(CandidateProfileResponse.builder().headline("Java Developer").build()).build());
        when(jobPostingRepository.searchOpenJobs(any(), any(), any())).thenReturn(new DomainPage<>(List.of(), 0, 0, 0, 100));
        assertThat(service.getSkillMap("cand@x.test").getJobs()).isEmpty();
        verifyNoInteractions(cvJdScoringPort);
    }

    @Test
    void ungVienNopLaiChiChamDonMoiNhat() {
        givenJob(40L, JobStatus.ACTIVE);
        Application moi = mock(Application.class);
        when(moi.getId()).thenReturn(201L);
        when(moi.getCandidateId()).thenReturn(3L);
        Application cuBiTuChoi = mock(Application.class);
        when(cuBiTuChoi.getId()).thenReturn(200L);
        when(cuBiTuChoi.getCandidateId()).thenReturn(3L);
        // findByJobId trả mới nhất trước
        when(applicationRepository.findByJobId(eq(40L), any()))
                .thenReturn(new DomainPage<>(List.of(moi, cuBiTuChoi), 2, 1, 0, 200));
        when(candidateService.getProfilesForMatching(any())).thenReturn(Map.of());

        List<ApplicationMatchResponse> rows = service.rankApplicationsForJob("emp@x.test", 40L);

        assertThat(rows).extracting(ApplicationMatchResponse::getApplicationId).containsExactly(201L);
    }

    @Test
    void xepHangNapHoSoTheoLoMotLan() {
        givenJob(40L, JobStatus.ACTIVE);
        Application a1 = mock(Application.class);
        when(a1.getId()).thenReturn(100L);
        when(a1.getCandidateId()).thenReturn(3L);
        Application a2 = mock(Application.class);
        when(a2.getId()).thenReturn(101L);
        when(a2.getCandidateId()).thenReturn(4L);   // chưa có hồ sơ online
        when(applicationRepository.findByJobId(eq(40L), any())).thenReturn(new DomainPage<>(List.of(a1, a2), 2, 1, 0, 200));

        CandidateProfileFullResponse profile = CandidateProfileFullResponse.builder()
                .profile(CandidateProfileResponse.builder().fullName("Minh").summary("Lập trình viên Java Spring Boot").build())
                .build();
        when(candidateService.getProfilesForMatching(any())).thenReturn(Map.of(3L, profile));
        CvJdScoreResponse score = new CvJdScoreResponse();
        score.setScore(80.0);
        when(cvJdScoringPort.scoreBatch(any())).thenReturn(List.of(score));

        List<ApplicationMatchResponse> rows = service.rankApplicationsForJob("emp@x.test", 40L);

        assertThat(rows).hasSize(2);
        assertThat(rows.get(0).getCandidateName()).isEqualTo("Minh");
        assertThat(rows.get(1).getNote()).contains("chưa tạo hồ sơ");
        verify(candidateService, times(1)).getProfilesForMatching(any());
        verify(candidateService, never()).getFullProfile(anyLong());
    }

    @Test
    void xepHangChamTheoCvDaNopThayViHoSoOnline() {
        givenJob(41L, JobStatus.ACTIVE);
        Application a = mock(Application.class);
        when(a.getId()).thenReturn(200L);
        when(a.getCandidateId()).thenReturn(3L);
        when(a.getCvId()).thenReturn(9L);
        when(applicationRepository.findByJobId(eq(41L), any())).thenReturn(new DomainPage<>(List.of(a), 1, 1, 0, 200));
        // Hồ sơ online đã đổi sau khi nộp; CV đã nộp mới là thứ NTD đang xét
        when(candidateService.getProfilesForMatching(any())).thenReturn(Map.of(3L, CandidateProfileFullResponse.builder()
                .profile(CandidateProfileResponse.builder().fullName("Lan").summary("Kế toán tổng hợp").build()).build()));
        when(cvDocumentRepository.findAllByIds(any())).thenReturn(Map.of(9L, com.worklify.domain.candidate.model.CvDocument.builder()
                .id(9L).isGenerated(true)
                .rawText("{\"data\": {\"skills\": [{\"name\": \"Java\"}], \"objective\": [{\"description\": \"Backend Spring Boot\"}]}}")
                .build()));
        CvJdScoreResponse score = new CvJdScoreResponse();
        score.setScore(70.0);
        org.mockito.ArgumentCaptor<com.worklify.application.matching.dto.CvJdBatchRequest> captor =
                org.mockito.ArgumentCaptor.forClass(com.worklify.application.matching.dto.CvJdBatchRequest.class);
        when(cvJdScoringPort.scoreBatch(captor.capture())).thenReturn(List.of(score));

        List<ApplicationMatchResponse> rows = service.rankApplicationsForJob("emp@x.test", 41L);

        assertThat(captor.getValue().getCvs().get(0).getText()).contains("Backend Spring Boot").doesNotContain("Kế toán");
        assertThat(captor.getValue().getCvs().get(0).getSkills()).containsExactly("Java");
        assertThat(rows.get(0).getSource()).isEqualTo(ApplicationMatchResponse.SOURCE_SUBMITTED_CV);
    }
}
