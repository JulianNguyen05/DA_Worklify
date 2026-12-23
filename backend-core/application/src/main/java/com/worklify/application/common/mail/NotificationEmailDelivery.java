package com.worklify.application.common.mail;

import com.worklify.application.common.exception.EmailDeliveryException;
import com.worklify.application.common.port.EmailSenderPort;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Gửi một email thông báo qua SMTP, bỏ qua email đã gửi rồi (so theo messageId). Cả consumer của hàng đợi lẫn
 * nhánh gửi thẳng đều đi qua đây, nên trường hợp broker nhận message nhưng xác nhận quá chậm (đã gửi thẳng rồi
 * message mới tới consumer) cũng không thành hai email.
 * Danh sách đã gửi nằm trong bộ nhớ: backend dừng đúng lúc vừa gửi xong mà chưa kịp báo cho broker thì
 * email đó có thể tới hai lần sau khi khởi động lại; với email thông báo thì chấp nhận được.
 */
@Component
@RequiredArgsConstructor
public class NotificationEmailDelivery {

    static final int MAX_REMEMBERED = 10_000;

    private enum State { SENDING, SENT }

    private final EmailSenderPort emailSenderPort;

    private final Map<String, State> states = new LinkedHashMap<>() {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, State> eldest) {
            return size() > MAX_REMEMBERED;
        }
    };

    /**
     * @return false khi email này đã được gửi trước đó
     * @throws EmailDeliveryException khi SMTP lỗi, hoặc luồng khác đang gửi chính email này (chưa biết kết quả)
     */
    public boolean deliver(NotificationEmail email) {
        synchronized (states) {
            State state = states.get(email.messageId());
            if (state == State.SENT) return false;
            if (state == State.SENDING) {
                throw new EmailDeliveryException("Email đang được gửi ở luồng khác.", null);
            }
            states.put(email.messageId(), State.SENDING);
        }
        boolean sent = false;
        try {
            emailSenderPort.send(email.to(), email.subject(), email.body());
            sent = true;
            return true;
        } finally {
            synchronized (states) {
                if (sent) states.put(email.messageId(), State.SENT);
                else states.remove(email.messageId());
            }
        }
    }
}
