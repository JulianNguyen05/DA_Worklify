package com.worklify.infrastructure.messaging;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.worklify.application.common.mail.NotificationEmail;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.amqp.AmqpConnectException;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageDeliveryMode;
import org.springframework.amqp.core.ReturnedMessage;
import org.springframework.amqp.rabbit.connection.CorrelationData;
import org.springframework.amqp.rabbit.core.RabbitTemplate;

import java.time.Duration;
import java.util.List;
import java.util.function.Consumer;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class RabbitNotificationEmailQueueTest {

    private final RabbitTemplate template = mock(RabbitTemplate.class);
    private final ObjectMapper json = new ObjectMapper();
    private final RabbitNotificationEmailQueue queue = new RabbitNotificationEmailQueue(template, json,
            new NotificationQueueProperties(List.of(Duration.ofSeconds(10), Duration.ofMinutes(1)), Duration.ofMillis(100)));
    private final NotificationEmail email = NotificationEmail.of("a@x.test", "Tiêu đề", "Nội dung", "applicationId=1");

    private void brokerAnswers(Consumer<CorrelationData> answer) {
        doAnswer(i -> {
            answer.accept(i.getArgument(3));
            return null;
        }).when(template).send(anyString(), anyString(), any(Message.class), any(CorrelationData.class));
    }

    private void brokerAcks() {
        brokerAnswers(c -> c.getFuture().complete(new CorrelationData.Confirm(true, null)));
    }

    private Message sentTo(String queueName) {
        ArgumentCaptor<Message> message = ArgumentCaptor.forClass(Message.class);
        verify(template).send(eq(""), eq(queueName), message.capture(), any(CorrelationData.class));
        return message.getValue();
    }

    @Test
    void publishesPersistentJsonMessage() throws Exception {
        brokerAcks();
        queue.enqueue(email);
        Message message = sentTo("worklify.notification-email");
        assertThat(message.getMessageProperties().getDeliveryMode()).isEqualTo(MessageDeliveryMode.PERSISTENT);
        assertThat(message.getMessageProperties().getMessageId()).isEqualTo(email.messageId());
        assertThat(json.readValue(message.getBody(), NotificationEmail.class)).isEqualTo(email);
    }

    @Test
    void failsWhenBrokerDoesNotAcceptTheMessage() {
        brokerAnswers(c -> { }); // không xác nhận
        assertThatThrownBy(() -> queue.enqueue(email)).isInstanceOf(AmqpException.class);

        brokerAnswers(c -> c.getFuture().complete(new CorrelationData.Confirm(false, "đầy")));
        assertThatThrownBy(() -> queue.enqueue(email)).isInstanceOf(AmqpException.class);

        brokerAnswers(c -> { // xác nhận nhưng không có hàng đợi nào nhận
            c.setReturned(new ReturnedMessage(new Message(new byte[0]), 312, "NO_ROUTE", "", "q"));
            c.getFuture().complete(new CorrelationData.Confirm(true, null));
        });
        assertThatThrownBy(() -> queue.enqueue(email)).isInstanceOf(AmqpException.class);

        brokerAnswers(c -> { throw new AmqpConnectException(new java.net.ConnectException("tắt")); });
        assertThatThrownBy(() -> queue.enqueue(email)).isInstanceOf(AmqpException.class);
    }

    @Test
    void waitsLongerAfterEachFailure() {
        brokerAcks();
        assertThat(queue.retryLater(email, 1, "lỗi")).isEqualTo(Duration.ofSeconds(10));
        assertThat(sentTo("worklify.notification-email.retry-1").getMessageProperties().getExpiration()).isEqualTo("10000");

        assertThat(queue.retryLater(email, 2, "lỗi")).isEqualTo(Duration.ofMinutes(1));
        Message second = sentTo("worklify.notification-email.retry-2");
        assertThat(second.getMessageProperties().getExpiration()).isEqualTo("60000");
        assertThat(second.getMessageProperties().<Integer>getHeader(RabbitNotificationEmailQueue.FAILURES_HEADER)).isEqualTo(2);
    }

    @Test
    void goesToDeadQueueWhenOutOfRetries() {
        brokerAcks();
        assertThat(queue.retryLater(email, 3, "lỗi SMTP")).isNull();
        Message dead = sentTo("worklify.notification-email.dead");
        assertThat(dead.getMessageProperties().getExpiration()).isNull();
        assertThat(dead.getMessageProperties().getHeaders())
                .containsEntry(RabbitNotificationEmailQueue.LAST_ERROR_HEADER, "lỗi SMTP")
                .doesNotContainKey(RabbitNotificationEmailQueue.FAILURES_HEADER);
    }
}
