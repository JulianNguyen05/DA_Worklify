package com.worklify.infrastructure.messaging;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

import java.time.Duration;
import java.util.List;

/**
 * @param retryDelays    thời gian chờ trước mỗi lần gửi lại; hết danh sách thì email vào hàng đợi lỗi
 * @param confirmTimeout thời gian chờ broker xác nhận đã lưu message
 */
@ConfigurationProperties("worklify.notification-queue")
public record NotificationQueueProperties(
        @DefaultValue({"10s", "1m", "5m"}) List<Duration> retryDelays,
        @DefaultValue("5s") Duration confirmTimeout) {
}
