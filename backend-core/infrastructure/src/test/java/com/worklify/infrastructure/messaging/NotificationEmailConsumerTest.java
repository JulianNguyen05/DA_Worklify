package com.worklify.infrastructure.messaging;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.worklify.application.common.exception.EmailDeliveryException;
import com.worklify.application.common.mail.NotificationEmail;
import com.worklify.application.common.mail.NotificationEmailDelivery;
import com.worklify.application.common.port.EmailSenderPort;
import org.junit.jupiter.api.Test;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.AmqpRejectAndDontRequeueException;
import org.springframework.amqp.ImmediateRequeueAmqpException;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageBuilder;

import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class NotificationEmailConsumerTest {

    private final EmailSenderPort smtp = mock(EmailSenderPort.class);
    private final RabbitNotificationEmailQueue queue = mock(RabbitNotificationEmailQueue.class);
    private final ObjectMapper json = new ObjectMapper();
    private final NotificationEmailConsumer consumer =
            new NotificationEmailConsumer(new NotificationEmailDelivery(smtp), queue, json);
    private final NotificationEmail email = NotificationEmail.of("a@x.test", "S", "B", "applicationId=1");

    private Message message(Integer failures) throws Exception {
        MessageBuilder builder = MessageBuilder.withBody(json.writeValueAsBytes(email));
        if (failures != null) builder.setHeader(RabbitNotificationEmailQueue.FAILURES_HEADER, failures);
        return builder.build();
    }

    private void smtpFails() {
        doThrow(new EmailDeliveryException("lỗi", new IllegalStateException("550 <a@x.test> unknown")))
                .when(smtp).send(anyString(), anyString(), anyString());
    }

    @Test
    void sendsOnceWhenDeliveredTwice() throws Exception {
        consumer.onMessage(message(null));
        consumer.onMessage(message(null));
        verify(smtp, times(1)).send("a@x.test", "S", "B");
        verifyNoInteractions(queue);
    }

    @Test
    void schedulesRetryWithIncreasingFailureCount() throws Exception {
        smtpFails();
        consumer.onMessage(message(null));
        verify(queue).retryLater(eq(email), eq(1), argThat(e -> e.contains("550") && !e.contains("a@x.test")));
        consumer.onMessage(message(2));
        verify(queue).retryLater(eq(email), eq(3), anyString());
    }

    @Test
    void requeuesOnceThenRejectsWhenRetryCannotBeScheduled() throws Exception {
        smtpFails();
        when(queue.retryLater(any(), anyInt(), anyString())).thenThrow(new AmqpException("nack"));
        Message message = message(null);
        message.getMessageProperties().setRedelivered(false);
        assertThatThrownBy(() -> consumer.onMessage(message)).isInstanceOf(ImmediateRequeueAmqpException.class);
        message.getMessageProperties().setRedelivered(true);
        assertThatThrownBy(() -> consumer.onMessage(message)).isInstanceOf(AmqpRejectAndDontRequeueException.class);
    }

    @Test
    void rejectsUnreadableMessageWithoutLeakingContent() {
        for (String body : new String[]{"{\"to\":\"a@x.test\" hỏng", "null", "{\"to\":\"a@x.test\"}"}) {
            Message message = MessageBuilder.withBody(body.getBytes(StandardCharsets.UTF_8)).build();
            assertThatThrownBy(() -> consumer.onMessage(message))
                    .isInstanceOf(AmqpRejectAndDontRequeueException.class)
                    .hasNoCause()
                    .satisfies(e -> assertThat(e.getMessage()).doesNotContain("a@x.test"));
        }
        verifyNoInteractions(smtp, queue);
    }
}
