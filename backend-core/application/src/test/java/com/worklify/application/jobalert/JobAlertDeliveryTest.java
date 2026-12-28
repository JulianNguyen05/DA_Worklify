package com.worklify.application.jobalert;

import com.worklify.application.common.mail.NotificationMailer;
import com.worklify.application.jobalert.service.impl.JobAlertDelivery;
import com.worklify.application.matching.dto.CvJdScoreResponse;
import com.worklify.application.notification.service.NotificationService;
import com.worklify.domain.common.valueobject.EmailAddress;
import com.worklify.domain.auth.model.User;
import com.worklify.domain.auth.repository.UserRepository;
import com.worklify.domain.employer.model.CompanyProfile;
import com.worklify.domain.employer.repository.CompanyProfileRepository;
import com.worklify.domain.job.model.JobPosting;
import com.worklify.domain.job.repository.JobPostingRepository;
import com.worklify.domain.jobalert.model.JobMatchAlert;
import com.worklify.domain.jobalert.repository.JobAlertRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.LongStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class JobAlertDeliveryTest {

    @Mock JobAlertRepository repository;
    @Mock NotificationService notifications;
    @Mock NotificationMailer mailer;
    @Mock UserRepository users;
    @Mock JobPostingRepository jobs;
    @Mock CompanyProfileRepository companies;
    @InjectMocks JobAlertDelivery delivery;

    private static JobPosting job(long id) {
        return JobPosting.builder().id(id).companyId(10L).title("Tin " + id).build();
    }

    @Test
    void bellOnlyForNewAlertsAndAtMostFiveADay() {
        Map<Long, CvJdScoreResponse> matches = new LinkedHashMap<>();
        for (long user = 1; user <= 3; user++) {
            matches.put(user, CvJdScoreResponse.builder().score(82.4)
                    .missingSkills(List.of("Docker", "Kafka", "AWS", "Go")).build());
        }
        when(repository.saveIfAbsent(any())).thenReturn(true);
        when(repository.saveIfAbsent(argThat(a -> a != null && a.userId() == 2L))).thenReturn(false); // đã báo trước đó
        when(repository.countSince(any(), any())).thenReturn(Map.of(1L, 4L, 3L, 5L));

        assertThat(delivery.alert(job(5), "FinNova", matches)).isEqualTo(2);

        verify(notifications).notifyUser(1L, "Việc mới hợp với bạn: Tin 5",
                "FinNova · Phù hợp 82/100 · Còn thiếu: Docker, Kafka, AWS", "/jobs/5");
        verifyNoMoreInteractions(notifications);
    }

    @Test
    void digestListsTenJobsAndTellsHowToTurnItOff() {
        List<JobMatchAlert> alerts = LongStream.rangeClosed(1, 12)
                .mapToObj(i -> new JobMatchAlert(i, 7L, i, 80, null, LocalDateTime.now())).toList();
        when(repository.markEmailed(eq(7L), any(), any())).thenReturn(12);
        when(repository.findOpenAlertsEmailedAt(eq(7L), any(), any())).thenReturn(alerts);
        when(users.findById(7L)).thenReturn(Optional.of(User.builder().id(7L).email(new EmailAddress("lan@x.test")).build()));
        when(jobs.findAllByIds(any())).thenReturn(LongStream.rangeClosed(1, 10).boxed()
                .collect(java.util.stream.Collectors.toMap(i -> i, JobAlertDeliveryTest::job)));
        when(companies.findAllByIds(any())).thenReturn(Map.of(10L, CompanyProfile.builder().id(10L).companyName("FinNova").build()));

        delivery.sendEmail(7L);

        ArgumentCaptor<String> body = ArgumentCaptor.forClass(String.class);
        verify(mailer).sendAfterCommit(eq("lan@x.test"), eq("Worklify: 12 việc mới hợp với bạn"), body.capture(), anyString());
        assertThat(body.getValue()).contains("Tin 1\n  FinNova · Phù hợp 80/100\n  http://localhost:5173/jobs/1\n")
                .contains("Và 2 tin khác", "/candidate/settings").doesNotContain("/jobs/11");
    }

    @Test
    void noEmailWhenAnotherRoundSentItOrAllJobsClosed() {
        when(repository.markEmailed(anyLong(), any(), any())).thenReturn(0, 3);
        when(repository.findOpenAlertsEmailedAt(anyLong(), any(), any())).thenReturn(List.of());
        when(users.findById(7L)).thenReturn(Optional.of(User.builder().id(7L).email(new EmailAddress("lan@x.test")).build()));
        delivery.sendEmail(7L);
        delivery.sendEmail(7L);
        verifyNoInteractions(mailer);
    }
}
