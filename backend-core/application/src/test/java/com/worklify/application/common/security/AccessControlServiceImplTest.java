package com.worklify.application.common.security;

import com.worklify.application.common.exception.ForbiddenOperationException;
import com.worklify.application.subscription.PlanFeature;
import com.worklify.application.subscription.PlanGuard;
import com.worklify.domain.application.model.Application;
import com.worklify.domain.application.repository.ApplicationRepository;
import com.worklify.domain.auth.model.User;
import com.worklify.domain.auth.repository.UserRepository;
import com.worklify.domain.candidate.repository.CandidateProfileRepository;
import com.worklify.domain.candidate.repository.CvDocumentRepository;
import com.worklify.domain.employer.model.CompanyProfile;
import com.worklify.domain.employer.repository.CompanyProfileRepository;
import com.worklify.domain.job.model.JobPosting;
import com.worklify.domain.job.repository.JobPostingRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Phân quyền theo chủ sở hữu: nhà tuyển dụng chỉ thấy dữ liệu của công ty mình, ứng viên chỉ thấy của mình. */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class AccessControlServiceImplTest {

    private static final String EMPLOYER = "hr@finnova.test";
    private static final String OTHER_EMPLOYER = "hr@other.test";
    private static final String CANDIDATE = "minh@demo.test";

    @Mock UserRepository userRepository;
    @Mock CompanyProfileRepository companyProfileRepository;
    @Mock JobPostingRepository jobPostingRepository;
    @Mock ApplicationRepository applicationRepository;
    @Mock CvDocumentRepository cvDocumentRepository;
    @Mock CandidateProfileRepository candidateProfileRepository;
    @Mock PlanGuard planGuard;
    @InjectMocks AccessControlServiceImpl accessControl;

    @BeforeEach
    void setUp() {
        givenUser(EMPLOYER, 1L);
        givenUser(OTHER_EMPLOYER, 2L);
        givenUser(CANDIDATE, 3L);
        givenCompany(1L, 10L);    // user 1 sở hữu công ty 10
        givenCompany(2L, 20L);    // user 2 sở hữu công ty 20

        JobPosting job = mock(JobPosting.class);
        when(job.getCompanyId()).thenReturn(10L);
        when(jobPostingRepository.findById(100L)).thenReturn(Optional.of(job));

        Application app = mock(Application.class);
        when(app.getJobId()).thenReturn(100L);
        when(app.getCandidateId()).thenReturn(3L);
        when(applicationRepository.findById(1000L)).thenReturn(Optional.of(app));
    }

    private void givenUser(String email, Long id) {
        User user = mock(User.class);
        when(user.getId()).thenReturn(id);
        when(userRepository.findByEmail(email)).thenReturn(Optional.of(user));
    }

    private void givenCompany(Long userId, Long companyId) {
        CompanyProfile company = mock(CompanyProfile.class);
        when(company.getId()).thenReturn(companyId);
        when(companyProfileRepository.findByUserId(userId)).thenReturn(Optional.of(company));
    }

    @Test
    void isSelfChiDungVoiChinhMinh() {
        assertThat(accessControl.isSelf(3L, CANDIDATE)).isTrue();
        assertThat(accessControl.isSelf(1L, CANDIDATE)).isFalse();
        assertThat(accessControl.isSelf(3L, "khong-ton-tai@test")).isFalse();
        assertThat(accessControl.isSelf(null, CANDIDATE)).isFalse();
    }

    @Test
    void nhaTuyenDungChiSoHuuCongTyVaTinCuaMinh() {
        assertThat(accessControl.ownsCompany(10L, EMPLOYER)).isTrue();
        assertThat(accessControl.ownsCompany(10L, OTHER_EMPLOYER)).isFalse();
        assertThat(accessControl.ownsJob(100L, EMPLOYER)).isTrue();
        assertThat(accessControl.ownsJob(100L, OTHER_EMPLOYER)).isFalse();
        assertThat(accessControl.ownsJob(999L, EMPLOYER)).isFalse();   // tin không tồn tại
    }

    @Test
    void donUngTuyenChiUngVienVaCongTyDangTinDuocXem() {
        assertThat(accessControl.canViewApplication(1000L, CANDIDATE)).isTrue();
        assertThat(accessControl.canViewApplication(1000L, EMPLOYER)).isTrue();
        assertThat(accessControl.canViewApplication(1000L, OTHER_EMPLOYER)).isFalse();
        assertThat(accessControl.canViewApplication(null, EMPLOYER)).isFalse();
    }

    @Test
    void donDaRutChiUngVienConXemDuoc() {
        var app = applicationRepository.findById(1000L).orElseThrow();
        when(app.getStatus()).thenReturn(com.worklify.domain.application.model.ApplicationStatus.WITHDRAWN);
        assertThat(accessControl.canViewApplication(1000L, CANDIDATE)).isTrue();
        assertThat(accessControl.canViewApplication(1000L, EMPLOYER)).isFalse();
    }

    @Test
    void requireUserIdBaoLoiKhiKhongXacDinhDuocNguoiDung() {
        assertThat(accessControl.requireUserId(CANDIDATE)).isEqualTo(3L);
        assertThatThrownBy(() -> accessControl.requireUserId(" "))
                .isInstanceOf(ForbiddenOperationException.class);
    }
    @Test
    void hoSoUngVienChiMoChoCongTyDaNhanDonHoacGoiCoTimUngVien() {
        // Ứng viên 3 đã nộp đơn vào công ty 10, chưa nộp vào công ty 20
        when(applicationRepository.existsByCandidateIdAndCompanyId(3L, 10L)).thenReturn(true);
        when(applicationRepository.existsByCandidateIdAndCompanyId(3L, 20L)).thenReturn(false);
        when(planGuard.limitOf(2L, PlanFeature.CANDIDATE_SEARCH)).thenReturn(0);

        assertThat(accessControl.canViewCandidateProfile(3L, EMPLOYER)).isTrue();
        assertThat(accessControl.canViewCandidateProfile(3L, OTHER_EMPLOYER)).isFalse();
        // Người không có công ty (ứng viên khác) không bao giờ qua
        assertThat(accessControl.canViewCandidateProfile(3L, CANDIDATE)).isFalse();
        assertThat(accessControl.canViewCandidateProfile(null, EMPLOYER)).isFalse();

        // Gói có "Tìm kiếm ứng viên" thì xem được cả người chưa nộp đơn
        when(planGuard.limitOf(2L, PlanFeature.CANDIDATE_SEARCH)).thenReturn(1);
        User candidate = mock(User.class);
        when(candidate.getRole()).thenReturn(com.worklify.domain.auth.model.Role.CANDIDATE);
        when(candidate.getStatus()).thenReturn(com.worklify.domain.auth.model.UserStatus.ACTIVE);
        when(userRepository.findById(3L)).thenReturn(Optional.of(candidate));
        assertThat(accessControl.canViewCandidateProfile(3L, OTHER_EMPLOYER)).isTrue();

        // ...trừ tài khoản ứng viên đã bị khoá (không còn xuất hiện trong kết quả tìm kiếm)
        when(candidate.getStatus()).thenReturn(com.worklify.domain.auth.model.UserStatus.BANNED);
        assertThat(accessControl.canViewCandidateProfile(3L, OTHER_EMPLOYER)).isFalse();
        // ...và hồ sơ không còn tài khoản
        when(userRepository.findById(3L)).thenReturn(Optional.empty());
        assertThat(accessControl.canViewCandidateProfile(3L, OTHER_EMPLOYER)).isFalse();
    }
}
