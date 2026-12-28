package com.worklify.infrastructure.persistence.jobalert;

import com.worklify.domain.application.model.ApplicationStatus;
import com.worklify.domain.auth.model.Role;
import com.worklify.domain.auth.model.UserStatus;
import com.worklify.domain.employer.model.VerificationStatus;
import com.worklify.domain.job.model.JobStatus;
import com.worklify.domain.jobalert.model.JobAlertSettings;
import com.worklify.domain.jobalert.model.JobMatchAlert;
import com.worklify.domain.jobalert.model.QueuedJob;
import com.worklify.infrastructure.persistence.adapter.JobAlertRepositoryAdapter;
import com.worklify.infrastructure.persistence.entity.*;
import com.worklify.infrastructure.persistence.repository.JobAlertQueueJpaRepository;
import com.worklify.infrastructure.persistence.repository.JobAlertSettingsJpaRepository;
import com.worklify.infrastructure.persistence.repository.JobMatchAlertJpaRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.autoconfigure.domain.EntityScan;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.autoconfigure.orm.jpa.TestEntityManager;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.FilterType;
import org.springframework.context.annotation.Import;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/** Chạy truy vấn thật trên H2: ai được chấm, không báo trùng, gửi email đúng người và đúng lúc. */
@DataJpaTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:jobalert;MODE=MySQL",
        "spring.jpa.hibernate.ddl-auto=create-drop"})
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
class JobAlertQueryTest {

    @Configuration
    @EnableAutoConfiguration
    @EntityScan(basePackageClasses = JobMatchAlertJpaEntity.class)
    @EnableJpaRepositories(basePackageClasses = JobMatchAlertJpaRepository.class, includeFilters =
            @ComponentScan.Filter(type = FilterType.ASSIGNABLE_TYPE, classes = {JobMatchAlertJpaRepository.class,
                    JobAlertQueueJpaRepository.class, JobAlertSettingsJpaRepository.class}),
            considerNestedRepositories = false)
    @Import(JobAlertRepositoryAdapter.class)
    static class Config {
    }

    private static final LocalDateTime NOW = LocalDateTime.of(2030, 1, 15, 9, 0);
    private static final LocalDateTime TODAY = LocalDateTime.of(2030, 1, 15, 0, 0);

    @Autowired TestEntityManager em;
    @Autowired JobAlertRepositoryAdapter alerts;

    private Long lan, huy, company, job;

    @BeforeEach
    void data() {
        lan = candidate("lan@x.test");
        huy = candidate("huy@x.test");
        Long owner = user("finnova@x.test", Role.EMPLOYER, UserStatus.ACTIVE);
        company = em.persist(CompanyProfileJpaEntity.builder().userId(owner).companyName("FinNova")
                .verificationStatus(VerificationStatus.APPROVED).build()).getId();
        job = job(JobStatus.ACTIVE, NOW.plusDays(5));
    }

    @Test
    void queueKeepsANewRequestMadeWhileTheOldOneRuns() {
        alerts.enqueue(job, NOW);
        assertThat(alerts.findDueJobIds(NOW, 10)).containsExactly(job);
        QueuedJob first = alerts.claim(job, NOW, NOW.plusMinutes(30)).orElseThrow();
        assertThat(first.attempts()).isEqualTo(1);
        // Đang có người giữ
        assertThat(alerts.claim(job, NOW, NOW.plusMinutes(30))).isEmpty();
        assertThat(alerts.findDueJobIds(NOW, 10)).isEmpty();

        alerts.enqueue(job, NOW.plusMinutes(1)); // mở lại trong lúc đang chấm
        alerts.finish(first);
        alerts.retryAt(first, NOW.plusDays(1));
        QueuedJob second = alerts.claim(job, NOW.plusMinutes(1), NOW.plusMinutes(31)).orElseThrow();
        assertThat(second.version()).isEqualTo(first.version() + 1);
        assertThat(second.attempts()).isEqualTo(1);
        alerts.finish(second);
        assertThat(alerts.findDueJobIds(NOW.plusDays(9), 10)).isEmpty();
    }

    @Test
    void onlyCandidatesWhoCanUseTheAlertAreScored() {
        user("noprofile@x.test", Role.CANDIDATE, UserStatus.ACTIVE);
        Long banned = candidate("banned@x.test");
        em.find(UserJpaEntity.class, banned).setStatus(UserStatus.BANNED);
        Long off = candidate("off@x.test");
        alerts.saveSettings(new JobAlertSettings(off, false, true, 75), NOW);
        Long applied = candidate("applied@x.test");
        application(job, applied, ApplicationStatus.PENDING);
        Long withdrawn = candidate("withdrawn@x.test");
        application(job, withdrawn, ApplicationStatus.WITHDRAWN);
        Long alerted = candidate("alerted@x.test");
        alert(alerted, job, NOW);

        assertThat(alerts.findCandidateIdsToScore(job, 0L, 10)).containsExactly(lan, huy, withdrawn);
        assertThat(alerts.findCandidateIdsToScore(job, lan, 1)).containsExactly(huy);
    }

    @Test
    void sameJobIsNeverAlertedTwice() {
        assertThat(alert(lan, job, NOW)).isTrue();
        assertThat(alert(lan, job, NOW.plusDays(1))).isFalse();
        assertThat(alert(huy, job, NOW.minusDays(1))).isTrue();
        assertThat(alerts.countSince(List.of(lan, huy), TODAY)).isEqualTo(Map.of(lan, 1L));
    }

    @Test
    void listHidesJobsNoLongerWorthOpening() {
        Long closed = job(JobStatus.CLOSED, NOW.plusDays(5));
        Long expired = job(JobStatus.ACTIVE, NOW.minusMinutes(1));
        Long applied = job(JobStatus.ACTIVE, null);
        application(applied, lan, ApplicationStatus.REVIEWED);
        for (Long id : List.of(job, closed, expired, applied)) alert(lan, id, NOW);

        assertThat(alerts.findOpenAlerts(lan, NOW, 10)).extracting(JobMatchAlert::jobId).containsExactly(job);
        assertThat(alerts.findOpenAlerts(huy, NOW, 10)).isEmpty();

        em.find(CompanyProfileJpaEntity.class, company).setVerificationStatus(VerificationStatus.REJECTED);
        em.flush();
        assertThat(alerts.findOpenAlerts(lan, NOW, 10)).isEmpty();
    }

    @Test
    void digestOncePerDayAfterJobsSettleAndOnlyIfWanted() {
        Long second = job(JobStatus.ACTIVE, null);
        Long third = job(JobStatus.ACTIVE, null);
        alert(lan, job, NOW.minusMinutes(20));
        alert(lan, second, NOW.minusMinutes(1));
        alert(huy, job, NOW.minusMinutes(5));                 // chưa đủ lâu
        Long noEmail = candidate("noemail@x.test");
        alerts.saveSettings(new JobAlertSettings(noEmail, true, false, 75), NOW);
        alert(noEmail, job, NOW.minusHours(1));
        Long old = candidate("old@x.test");
        alert(old, job, NOW.minusDays(3));

        assertThat(toEmail(NOW)).containsExactly(lan);
        assertThat(alerts.markEmailed(lan, NOW.minusDays(2), NOW)).isEqualTo(2);
        assertThat(alerts.markEmailed(lan, NOW.minusDays(2), NOW)).isZero();
        assertThat(alerts.findOpenAlertsEmailedAt(lan, NOW, NOW)).extracting(JobMatchAlert::jobId)
                .containsExactlyInAnyOrder(job, second);

        // Tin tới sau email hôm nay: để dành sang mai
        alert(lan, third, NOW.plusMinutes(5));
        assertThat(toEmail(NOW.plusHours(2))).containsExactly(huy);
        assertThat(alerts.findUserIdsToEmail(NOW.minusDays(1), NOW.plusDays(1), TODAY.plusDays(1), 10)).contains(lan);
    }

    @Test
    void settingsDefaultUntilSavedThenOverwritten() {
        assertThat(alerts.getSettings(lan)).isEqualTo(JobAlertSettings.defaults(lan));
        alerts.saveSettings(new JobAlertSettings(lan, true, false, 60), NOW);
        alerts.saveSettings(new JobAlertSettings(lan, true, true, 50), NOW);
        assertThat(alerts.getSettings(List.of(lan, huy))).isEqualTo(Map.of(
                lan, new JobAlertSettings(lan, true, true, 50), huy, JobAlertSettings.defaults(huy)));
    }

    private List<Long> toEmail(LocalDateTime now) {
        return alerts.findUserIdsToEmail(now.minusDays(2), now.minusMinutes(10), TODAY, 10);
    }

    private boolean alert(Long userId, Long jobId, LocalDateTime at) {
        em.flush();
        return alerts.saveIfAbsent(new JobMatchAlert(null, userId, jobId, 80, "Docker", at));
    }

    private Long candidate(String email) {
        Long id = user(email, Role.CANDIDATE, UserStatus.ACTIVE);
        em.persist(CandidateProfileJpaEntity.builder().userId(id).fullName(email).build());
        return id;
    }

    private Long user(String email, Role role, UserStatus status) {
        return em.persist(UserJpaEntity.builder().email(email).password("x").role(role).status(status).build()).getId();
    }

    private Long job(JobStatus status, LocalDateTime expiresAt) {
        return em.persist(JobPostingJpaEntity.builder().companyId(company).title("Java").description("x")
                .requirements("x").location("Hà Nội").status(status).createdAt(NOW).expiresAt(expiresAt).build()).getId();
    }

    private void application(Long jobId, Long userId, ApplicationStatus status) {
        em.persist(ApplicationJpaEntity.builder().jobId(jobId).candidateId(userId).status(status).appliedAt(NOW).attemptNo(1).build());
    }
}
