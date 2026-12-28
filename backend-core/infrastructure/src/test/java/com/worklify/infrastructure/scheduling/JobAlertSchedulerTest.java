package com.worklify.infrastructure.scheduling;

import com.worklify.application.jobalert.service.impl.JobAlertDelivery;
import com.worklify.application.jobalert.service.impl.JobAlertProcessor;
import com.worklify.domain.jobalert.repository.JobAlertRepository;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class JobAlertSchedulerTest {

    private final JobAlertDelivery delivery = mock(JobAlertDelivery.class);
    private final JobAlertRepository repository = mock(JobAlertRepository.class);
    private final JobAlertScheduler scheduler = new JobAlertScheduler(mock(JobAlertProcessor.class), delivery, repository);

    @Test
    void noEmailAtNight() {
        scheduler.sendEmails(LocalDateTime.of(2030, 1, 1, 7, 59));
        scheduler.sendEmails(LocalDateTime.of(2030, 1, 1, 21, 0));
        verifyNoInteractions(repository, delivery);
    }

    @Test
    void oneFailureDoesNotStopTheOthers() {
        LocalDateTime now = LocalDateTime.of(2030, 1, 3, 8, 0);
        when(repository.findUserIdsToEmail(any(), any(), any(), anyInt())).thenReturn(List.of(1L, 2L));
        doThrow(new IllegalStateException("lỗi")).when(delivery).sendEmail(1L);
        scheduler.sendEmails(now);
        verify(repository).findUserIdsToEmail(now.minusDays(2), now.minusMinutes(10), LocalDateTime.of(2030, 1, 3, 0, 0), 100);
        verify(delivery).sendEmail(2L);
    }
}
