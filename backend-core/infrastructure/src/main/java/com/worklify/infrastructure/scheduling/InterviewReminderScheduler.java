package com.worklify.infrastructure.scheduling;

import com.worklify.application.jobapplication.service.InterviewService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Quét định kỳ các lịch phỏng vấn tới giờ nhắc. Mỗi lịch xử lý trong một transaction riêng, lỗi một lịch không
 * chặn lịch khác. Backend tắt đúng giờ nhắc thì lần chạy sau vẫn nhắc bù nếu chưa tới giờ hẹn.
 */
@Slf4j
@Component
@EnableScheduling
@RequiredArgsConstructor
@ConditionalOnProperty(name = "worklify.interview-reminder.enabled", havingValue = "true", matchIfMissing = true)
public class InterviewReminderScheduler {

    private final InterviewService interviewService;

    @Scheduled(initialDelayString = "${worklify.interview-reminder.initial-delay:PT30S}",
            fixedDelayString = "${worklify.interview-reminder.interval:PT1M}")
    public void sendDueReminders() {
        for (Long applicationId : interviewService.findDueReminders()) {
            try {
                interviewService.sendReminder(applicationId);
            } catch (RuntimeException e) {
                log.warn("Không nhắc được lịch phỏng vấn (applicationId={})", applicationId, e);
            }
        }
    }
}
