package com.worklify.application.common.mail;

import com.worklify.application.common.exception.EmailDeliveryException;
import com.worklify.application.common.port.EmailSenderPort;
import com.worklify.application.common.port.NotificationEmailQueuePort;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.RejectedExecutionException;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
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

        NotificationMailer full = new NotificationMailer(new NotificationEmailDelivery(port), Optional.empty(), r -> { throw new RejectedExecutionException(); });
        assertThatCode(() -> full.sendAfterCommit("a@x.test", "S", "B", "test")).doesNotThrowAnyException();
    }

    @Test
    void queueAcceptsSoSmtpIsLeftToConsumer() {
        NotificationEmailQueuePort queue = mock(NotificationEmailQueuePort.class);
        mailerWith(queue).sendAfterCommit("a@x.test", "S", "B", "test");

        ArgumentCaptor<NotificationEmail> sent = ArgumentCaptor.forClass(NotificationEmail.class);
        verify(queue).enqueue(sent.capture());
        assertThat(sent.getValue().to()).isEqualTo("a@x.test");
        assertThat(sent.getValue().subject()).isEqualTo("S");
        assertThat(sent.getValue().body()).isEqualTo("B");
        assertThat(sent.getValue().messageId()).isNotBlank();
        verifyNoInteractions(port);
    }

    @Test
    void brokerDownFallsBackToDirectSend() {
        NotificationEmailQueuePort queue = mock(NotificationEmailQueuePort.class);
        doThrow(new IllegalStateException("broker tắt")).when(queue).enqueue(any());
        mailerWith(queue).sendAfterCommit("a@x.test", "S", "B", "test");
        verify(port).send("a@x.test", "S", "B");
    }

    @Test
    void queueIsNotTouchedBeforeCommit() {
        NotificationEmailQueuePort queue = mock(NotificationEmailQueuePort.class);
        TransactionSynchronizationManager.initSynchronization();
        mailerWith(queue).sendAfterCommit("a@x.test", "S", "B", "test");
        verifyNoInteractions(queue);
        new ArrayList<>(TransactionSynchronizationManager.getSynchronizations())
                .forEach(TransactionSynchronization::afterCommit);
        verify(queue).enqueue(any());
    }

    private NotificationMailer mailerWith(NotificationEmailQueuePort queue) {
        return new NotificationMailer(new NotificationEmailDelivery(port), Optional.of(queue), Runnable::run);
    }
}
