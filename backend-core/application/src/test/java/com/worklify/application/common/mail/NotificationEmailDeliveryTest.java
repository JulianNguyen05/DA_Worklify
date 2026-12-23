package com.worklify.application.common.mail;

import com.worklify.application.common.exception.EmailDeliveryException;
import com.worklify.application.common.port.EmailSenderPort;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

class NotificationEmailDeliveryTest {

    private final EmailSenderPort smtp = mock(EmailSenderPort.class);
    private final NotificationEmailDelivery delivery = new NotificationEmailDelivery(smtp);
    private final NotificationEmail email = NotificationEmail.of("a@x.test", "S", "B", "applicationId=1");

    @Test
    void sameMessageIsSentOnce() {
        assertThat(delivery.deliver(email)).isTrue();
        assertThat(delivery.deliver(email)).isFalse();
        verify(smtp, times(1)).send("a@x.test", "S", "B");
    }

    @Test
    void failedMessageCanBeSentAgain() {
        doThrow(new EmailDeliveryException("down", null)).doNothing().when(smtp).send(anyString(), anyString(), anyString());
        assertThatThrownBy(() -> delivery.deliver(email)).isInstanceOf(EmailDeliveryException.class);
        assertThat(delivery.deliver(email)).isTrue();
    }

    @Test
    void messageBeingSentIsNotReportedAsSent() {
        // Trong lúc đang gửi, bản sao tới: chưa biết kết quả nên phải báo lỗi để hàng đợi giữ lại
        doAnswer(i -> {
            assertThatThrownBy(() -> delivery.deliver(email)).isInstanceOf(EmailDeliveryException.class);
            return null;
        }).when(smtp).send(anyString(), anyString(), anyString());
        assertThat(delivery.deliver(email)).isTrue();
        verify(smtp, times(1)).send(anyString(), anyString(), anyString());
    }

    @Test
    void toStringHidesPersonalData() {
        assertThat(email.toString()).contains("applicationId=1").doesNotContain("a@x.test", "S,", "B,");
    }
}
