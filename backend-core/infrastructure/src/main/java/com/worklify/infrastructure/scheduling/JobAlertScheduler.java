package com.worklify.infrastructure.scheduling;

import com.worklify.application.jobalert.service.impl.JobAlertDelivery;
import com.worklify.application.jobalert.service.impl.JobAlertProcessor;
import com.worklify.domain.jobalert.repository.JobAlertRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.LocalDateTime;

/** Báo việc hợp: chấm các tin vừa mở, và gửi email gộp mỗi người tối đa một lần một ngày. */
@Slf4j
@Component
@EnableScheduling
@RequiredArgsConstructor
@ConditionalOnProperty(name = "worklify.job-alert.enabled", havingValue = "true", matchIfMissing = true)
public class JobAlertScheduler {

    /** Không gửi email ban đêm; tin đêm nay được gộp vào email sáng mai. */
    static final int EMAIL_FROM_HOUR = 8;
    static final int EMAIL_UNTIL_HOUR = 21;
    private static final int EMAILS_PER_ROUND = 100;

    private final JobAlertProcessor processor;
    private final JobAlertDelivery delivery;
    private final JobAlertRepository jobAlertRepository;

    /** Chờ một lúc sau tin đầu tiên để các tin duyệt cùng đợt vào chung một email. */
    @Value("${worklify.job-alert.email-delay:PT10M}")
    private Duration emailDelay = Duration.ofMinutes(10);

    @Scheduled(initialDelayString = "${worklify.job-alert.initial-delay:PT30S}",
            fixedDelayString = "${worklify.job-alert.interval:PT1M}")
    public void processNewJobs() {
        processor.processDueJobs();
    }

    @Scheduled(initialDelayString = "${worklify.job-alert.initial-delay:PT30S}",
            fixedDelayString = "${worklify.job-alert.interval:PT1M}")
    public void sendEmails() {
        sendEmails(LocalDateTime.now());
    }

    void sendEmails(LocalDateTime now) {
        if (now.getHour() < EMAIL_FROM_HOUR || now.getHour() >= EMAIL_UNTIL_HOUR) {
            return;
        }
        for (Long userId : jobAlertRepository.findUserIdsToEmail(now.minusDays(JobAlertDelivery.EMAIL_WITHIN_DAYS),
                now.minus(emailDelay), now.toLocalDate().atStartOfDay(), EMAILS_PER_ROUND)) {
            try {
                delivery.sendEmail(userId);
            } catch (RuntimeException e) {
                log.warn("Không gửi được email báo việc hợp (userId={})", userId, e);
            }
        }
    }
}
