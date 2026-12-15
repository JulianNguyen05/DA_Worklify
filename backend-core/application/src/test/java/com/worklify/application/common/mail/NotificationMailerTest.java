package com.worklify.application.common.mail;

import com.worklify.application.common.exception.EmailDeliveryException;
import com.worklify.application.common.port.EmailSenderPort;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.RejectedExecutionException;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

class NotificationMailerTest {

    private final EmailSenderPort port = mock(EmailSenderPort.class);

    @AfterEach
    void clear() {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.clearSynchronization();
        }
    }

    @Test
    void insideTransactionWaitsForCommit() {
        TransactionSynchronizationManager.initSynchronization();
        NotificationMailer.direct(port).sendAfterCommit("a@x.test", "S", "B", "test");
        verifyNoInteractions(port); // chưa commit thì chưa gửi

        List<TransactionSynchronization> syncs = new ArrayList<>(TransactionSynchronizationManager.getSynchronizations());
        syncs.forEach(TransactionSynchronization::afterCommit);
        verify(port).send("a@x.test", "S", "B");
    }

    @Test
    void rollbackSendsNothing() {
        TransactionSynchronizationManager.initSynchronization();
        NotificationMailer.direct(port).sendAfterCommit("a@x.test", "S", "B", "test");
        TransactionSynchronizationManager.getSynchronizations()
                .forEach(s -> s.afterCompletion(TransactionSynchronization.STATUS_ROLLED_BACK));
        verifyNoInteractions(port);
    }

    @Test
    void smtpFailureAndFullQueueAreSwallowed() {
        doThrow(new EmailDeliveryException("down", null)).when(port).send(anyString(), anyString(), anyString());
        assertThatCode(() -> NotificationMailer.direct(port).sendAfterCommit("a@x.test", "S", "B", "test"))
                .doesNotThrowAnyException();

        NotificationMailer full = new NotificationMailer(port, r -> { throw new RejectedExecutionException(); });
        assertThatCode(() -> full.sendAfterCommit("a@x.test", "S", "B", "test")).doesNotThrowAnyException();
    }
}
