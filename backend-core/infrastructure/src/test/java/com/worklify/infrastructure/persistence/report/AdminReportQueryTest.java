package com.worklify.infrastructure.persistence.report;

import com.worklify.application.admin.dto.AdminReportOverview.ApplicationProgress;
import com.worklify.application.admin.dto.AdminReportOverview.PlanRevenue;
import com.worklify.application.admin.dto.AdminReportOverview.RankedItem;
import com.worklify.application.admin.port.AdminReportPort.HourlyValue;
import com.worklify.application.admin.port.AdminReportPort.Metric;
import com.worklify.domain.application.model.ApplicationStatus;
import com.worklify.domain.auth.model.Role;
import com.worklify.domain.auth.model.UserStatus;
import com.worklify.domain.employer.model.VerificationStatus;
import com.worklify.domain.interview.model.InterviewMode;
import com.worklify.domain.interview.model.InterviewStatus;
import com.worklify.domain.job.model.JobStatus;
import com.worklify.domain.subscription.model.PaymentStatus;
import com.worklify.domain.subscription.model.PlanTier;
import com.worklify.infrastructure.persistence.entity.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.autoconfigure.domain.EntityScan;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.autoconfigure.orm.jpa.TestEntityManager;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;

import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;

/** Chạy SQL báo cáo thật trên H2: đơn đã rút, giao dịch chưa thanh toán và dữ liệu ngoài kỳ không được tính. */
@DataJpaTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:report;MODE=MySQL",
        "spring.jpa.hibernate.ddl-auto=create-drop"})
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import(AdminReportQueryAdapter.class)
class AdminReportQueryTest {

    @Configuration
    @EnableAutoConfiguration
    @EntityScan(basePackageClasses = InterviewJpaEntity.class)
    static class Config {
    }

    private static final LocalDateTime FROM = LocalDateTime.of(2026, 12, 1, 0, 0);
    private static final LocalDateTime TO = LocalDateTime.of(2027, 1, 1, 0, 0);
    private static final LocalDateTime AT = LocalDateTime.of(2026, 12, 10, 9, 15);

    @Autowired TestEntityManager em;
    @Autowired AdminReportQueryAdapter report;

    private Long lan, finnova, javaJob, salesJob;

    @BeforeEach
    void data() {
        lan = user("lan@x.test", Role.CANDIDATE);
        finnova = user("finnova@x.test", Role.EMPLOYER);
        Long saomai = user("saomai@x.test", Role.EMPLOYER);
        javaJob = job(company(finnova, "FinNova"), "Công nghệ thông tin");
        salesJob = job(company(saomai, "Sao Mai"), null);
    }

    @Test
    void applicationsAreCountedByHourWithoutWithdrawnOrOutOfRange() {
        application(javaJob, ApplicationStatus.PENDING, AT, 1);
        application(javaJob, ApplicationStatus.REVIEWED, AT.plusMinutes(30), 2);
        application(javaJob, ApplicationStatus.WITHDRAWN, AT, 3);
        application(salesJob, ApplicationStatus.PENDING, FROM, 1);
        application(salesJob, ApplicationStatus.PENDING, TO, 2);
        em.flush();

        assertThat(report.hourly(Metric.APPLICATIONS, FROM, TO))
                .containsExactlyInAnyOrder(new HourlyValue(AT, 2), new HourlyValue(FROM, 1));
        assertThat(report.topCompanies(FROM, TO, 5))
                .containsExactly(new RankedItem("FinNova", 2), new RankedItem("Sao Mai", 1));
        assertThat(report.topCompanies(FROM, TO, 1)).hasSize(1);
        assertThat(report.topIndustries(FROM, TO, 5))
                .containsExactly(new RankedItem("Công nghệ thông tin", 2), new RankedItem(null, 1));
    }

    @Test
    void progressCountsHowFarApplicationsGot() {
        application(javaJob, ApplicationStatus.PENDING, AT, 1);
        application(javaJob, ApplicationStatus.WITHDRAWN, AT, 2);
        application(javaJob, ApplicationStatus.REJECTED, AT, 3);
        interview(application(javaJob, ApplicationStatus.INTERVIEW_SCHEDULED, AT, 4));
        interview(application(javaJob, ApplicationStatus.ACCEPTED, AT, 5));
        em.flush();

        assertThat(report.applicationProgress(FROM, TO)).isEqualTo(new ApplicationProgress(4, 3, 2, 1, 1, 1));
        assertThat(report.applicationProgress(TO, TO.plusDays(1))).isEqualTo(new ApplicationProgress(0, 0, 0, 0, 0, 0));
    }

    @Test
    void revenueOnlyCountsPaidTransactionsAtPaymentTime() {
        payment(lan, PlanTier.PRO, 99_000, PaymentStatus.PAID, AT);
        payment(finnova, PlanTier.PRO, 500_000, PaymentStatus.PAID, AT.plusMinutes(1));
        payment(finnova, PlanTier.PREMIUM, 900_000, PaymentStatus.CANCELLED, null);
        payment(lan, PlanTier.PREMIUM, 199_000, PaymentStatus.PAID, FROM.minusSeconds(1));
        em.flush();

        assertThat(report.hourly(Metric.REVENUE, FROM, TO)).containsExactly(new HourlyValue(AT, 599_000));
        assertThat(report.revenueByPlan(FROM, TO)).containsExactly(
                new PlanRevenue("EMPLOYER", "PRO", 1, 500_000), new PlanRevenue("CANDIDATE", "PRO", 1, 99_000));
        assertThat(report.findPaymentsBetween(FROM, TO)).extracting(r -> r.get("amount")).containsExactly(99_000L, 500_000L);
        assertThat(report.findPaymentsBetween(FROM, TO)).extracting(r -> r.get("status")).containsOnly("PAID");
    }

    private Long user(String email, Role role) {
        return em.persist(UserJpaEntity.builder().email(email).password("x").role(role)
                .status(UserStatus.ACTIVE).build()).getId();
    }

    private Long company(Long userId, String name) {
        return em.persist(CompanyProfileJpaEntity.builder().userId(userId).companyName(name)
                .verificationStatus(VerificationStatus.APPROVED).build()).getId();
    }

    private Long job(Long companyId, String industry) {
        return em.persist(JobPostingJpaEntity.builder().companyId(companyId).title("Tin").description("x")
                .location("Hà Nội").industry(industry).status(JobStatus.ACTIVE).createdAt(FROM).expiresAt(TO).build()).getId();
    }

    private Long application(Long jobId, ApplicationStatus status, LocalDateTime at, int attempt) {
        return em.persist(ApplicationJpaEntity.builder().jobId(jobId).candidateId(lan).status(status)
                .appliedAt(at).attemptNo(attempt).build()).getId();
    }

    private void interview(Long applicationId) {
        em.persist(InterviewJpaEntity.builder().applicationId(applicationId).scheduledAt(TO).durationMinutes(60)
                .mode(InterviewMode.ONLINE).status(InterviewStatus.PROPOSED).revision(1).createdAt(AT).build());
    }

    private void payment(Long userId, PlanTier tier, long amount, PaymentStatus status, LocalDateTime paidAt) {
        em.persist(PaymentTransactionJpaEntity.builder().userId(userId).tier(tier).months(1).amount(amount)
                .status(status).provider("SIMULATED").createdAt(AT).paidAt(paidAt).build());
    }
}
