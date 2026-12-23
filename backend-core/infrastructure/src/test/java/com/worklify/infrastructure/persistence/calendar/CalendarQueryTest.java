package com.worklify.infrastructure.persistence.calendar;

import com.worklify.application.calendar.dto.CalendarEventDto;
import com.worklify.application.calendar.dto.CalendarEventType;
import com.worklify.domain.application.model.ApplicationStatus;
import com.worklify.domain.auth.model.Role;
import com.worklify.domain.auth.model.UserStatus;
import com.worklify.domain.employer.model.VerificationStatus;
import com.worklify.domain.interview.model.InterviewMode;
import com.worklify.domain.interview.model.InterviewStatus;
import com.worklify.domain.job.model.JobStatus;
import com.worklify.infrastructure.persistence.entity.*;
import com.worklify.infrastructure.persistence.repository.CalendarJpaRepository;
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
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;

import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** Chạy JPQL thật trên H2: mỗi người chỉ thấy lịch của mình, và các mục đã huỷ / bị ẩn không hiện. */
@DataJpaTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:calendar;MODE=MySQL",
        "spring.jpa.hibernate.ddl-auto=create-drop"})
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
class CalendarQueryTest {

    @Configuration
    @EnableAutoConfiguration
    @EntityScan(basePackageClasses = InterviewJpaEntity.class)
    @EnableJpaRepositories(basePackageClasses = CalendarJpaRepository.class, includeFilters =
            @ComponentScan.Filter(type = FilterType.ASSIGNABLE_TYPE, classes = CalendarJpaRepository.class),
            considerNestedRepositories = false)
    static class Config {
    }

    private static final LocalDateTime FROM = LocalDateTime.of(2030, 1, 1, 0, 0);
    private static final LocalDateTime TO = LocalDateTime.of(2030, 2, 1, 0, 0);
    private static final LocalDateTime AT = LocalDateTime.of(2030, 1, 15, 9, 0);

    @Autowired TestEntityManager em;
    @Autowired CalendarJpaRepository calendar;

    private Long lan, huy, finnova, dataviet, finnovaCompany, datavietCompany, finnovaJob, datavietJob;

    @BeforeEach
    void data() {
        lan = user("lan@x.test", Role.CANDIDATE);
        huy = user("huy@x.test", Role.CANDIDATE);
        finnova = user("finnova@x.test", Role.EMPLOYER);
        dataviet = user("dataviet@x.test", Role.EMPLOYER);
        em.persist(CandidateProfileJpaEntity.builder().userId(lan).fullName("Trần Lan").build());
        finnovaCompany = company(finnova, "FinNova");
        datavietCompany = company(dataviet, "DataViet");
        finnovaJob = job(finnovaCompany, "Java", JobStatus.ACTIVE, AT);
        datavietJob = job(datavietCompany, "Data", JobStatus.ACTIVE, AT);
    }

    @Test
    void everyoneSeesOnlyTheirOwnInterviews() {
        Long lanApp = interview(finnovaJob, lan, ApplicationStatus.INTERVIEW_SCHEDULED, null, AT);
        Long huyApp = interview(datavietJob, huy, ApplicationStatus.INTERVIEW_SCHEDULED, null, AT);

        List<CalendarEventDto> ofLan = calendar.findCandidateInterviews(lan, FROM, TO);
        assertThat(ofLan).containsExactly(new CalendarEventDto(CalendarEventType.INTERVIEW, AT, finnovaJob, "Java",
                "FinNova", lanApp, 60, InterviewMode.ONLINE, InterviewStatus.PROPOSED));
        assertThat(calendar.findCandidateInterviews(huy, FROM, TO))
                .extracting(CalendarEventDto::applicationId).containsExactly(huyApp);
        assertThat(calendar.findEmployerInterviews(finnova, FROM, TO))
                .extracting(CalendarEventDto::applicationId, CalendarEventDto::withName)
                .containsExactly(org.assertj.core.groups.Tuple.tuple(lanApp, "Trần Lan"));
        // Ứng viên chưa có hồ sơ vẫn hiện (tên để trống)
        assertThat(calendar.findEmployerInterviews(dataviet, FROM, TO))
                .extracting(CalendarEventDto::applicationId, CalendarEventDto::withName)
                .containsExactly(org.assertj.core.groups.Tuple.tuple(huyApp, null));
        // Id ứng viên không dùng được như nhà tuyển dụng và ngược lại
        assertThat(calendar.findEmployerInterviews(lan, FROM, TO)).isEmpty();
        assertThat(calendar.findCandidateInterviews(finnova, FROM, TO)).isEmpty();
    }

    @Test
    void interviewCancelledByAnEarlierResultIsHiddenButHeldOnesStay() {
        interview(finnovaJob, lan, ApplicationStatus.REJECTED, AT.minusDays(2), AT);
        Long held = interview(datavietJob, lan, ApplicationStatus.REJECTED, AT.plusDays(2), AT);

        assertThat(calendar.findCandidateInterviews(lan, FROM, TO))
                .extracting(CalendarEventDto::applicationId).containsExactly(held);
        assertThat(calendar.findEmployerInterviews(finnova, FROM, TO)).isEmpty();
    }

    @Test
    void rangeIncludesStartAndExcludesEnd() {
        Long first = interview(finnovaJob, lan, ApplicationStatus.INTERVIEW_SCHEDULED, null, FROM);
        interview(datavietJob, lan, ApplicationStatus.INTERVIEW_SCHEDULED, null, TO);
        assertThat(calendar.findCandidateInterviews(lan, FROM, TO))
                .extracting(CalendarEventDto::applicationId).containsExactly(first);
    }

    @Test
    void savedJobDeadlinesOnlyForOpenJobsStillWorthApplyingTo() {
        Long closed = job(finnovaCompany, "Đã đóng", JobStatus.CLOSED, AT);
        Long applied = job(finnovaCompany, "Đã nộp", JobStatus.ACTIVE, AT);
        Long withdrawn = job(finnovaCompany, "Đã rút", JobStatus.ACTIVE, AT);
        application(applied, lan, ApplicationStatus.PENDING, null);
        application(withdrawn, lan, ApplicationStatus.WITHDRAWN, null);
        for (Long id : List.of(finnovaJob, closed, applied, withdrawn)) save(lan, id);
        save(huy, datavietJob);

        assertThat(calendar.findSavedJobDeadlines(lan, FROM, TO))
                .extracting(CalendarEventDto::jobId).containsExactlyInAnyOrder(finnovaJob, withdrawn);
        assertThat(calendar.findSavedJobDeadlines(huy, FROM, TO))
                .containsExactly(new CalendarEventDto(AT, datavietJob, "Data", "DataViet"));
    }

    @Test
    void employerDeadlinesOnlyForOwnOpenJobs() {
        job(finnovaCompany, "Chờ duyệt", JobStatus.PENDING, AT);
        assertThat(calendar.findEmployerJobDeadlines(finnova, FROM, TO))
                .containsExactly(new CalendarEventDto(AT, finnovaJob, "Java"));
        assertThat(calendar.findEmployerJobDeadlines(lan, FROM, TO)).isEmpty();
    }

    @Test
    void deadlinesOfHiddenCompaniesDisappear() {
        save(lan, finnovaJob);
        save(lan, datavietJob);
        em.find(CompanyProfileJpaEntity.class, finnovaCompany).setVerificationStatus(VerificationStatus.REJECTED);
        em.find(UserJpaEntity.class, dataviet).setStatus(UserStatus.BANNED);
        em.flush();

        assertThat(calendar.findSavedJobDeadlines(lan, FROM, TO)).isEmpty();
        assertThat(calendar.findEmployerJobDeadlines(finnova, FROM, TO)).isEmpty();
    }

    private Long user(String email, Role role) {
        return em.persist(UserJpaEntity.builder().email(email).password("x").role(role)
                .status(UserStatus.ACTIVE).build()).getId();
    }

    private Long company(Long userId, String name) {
        return em.persist(CompanyProfileJpaEntity.builder().userId(userId).companyName(name)
                .verificationStatus(VerificationStatus.APPROVED).build()).getId();
    }

    private Long job(Long companyId, String title, JobStatus status, LocalDateTime expiresAt) {
        return em.persist(JobPostingJpaEntity.builder().companyId(companyId).title(title).description("x")
                .location("Hà Nội").status(status).createdAt(FROM).expiresAt(expiresAt).build()).getId();
    }

    private Long application(Long jobId, Long candidateId, ApplicationStatus status, LocalDateTime statusUpdatedAt) {
        return em.persist(ApplicationJpaEntity.builder().jobId(jobId).candidateId(candidateId).status(status)
                .appliedAt(FROM).statusUpdatedAt(statusUpdatedAt).attemptNo(1).build()).getId();
    }

    private Long interview(Long jobId, Long candidateId, ApplicationStatus status, LocalDateTime statusUpdatedAt,
                           LocalDateTime at) {
        Long applicationId = application(jobId, candidateId, status, statusUpdatedAt);
        em.persist(InterviewJpaEntity.builder().applicationId(applicationId).scheduledAt(at).durationMinutes(60)
                .mode(InterviewMode.ONLINE).status(InterviewStatus.PROPOSED).revision(1).createdAt(FROM).build());
        return applicationId;
    }

    private void save(Long candidateId, Long jobId) {
        em.persist(SavedJobJpaEntity.builder().candidateId(candidateId).jobId(jobId).savedAt(FROM).build());
    }
}
