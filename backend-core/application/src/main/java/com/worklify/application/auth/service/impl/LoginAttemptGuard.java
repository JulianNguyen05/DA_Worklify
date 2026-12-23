package com.worklify.application.auth.service.impl;

import com.worklify.application.common.exception.TooManyRequestsException;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Chặn dò mật khẩu theo tài khoản: sai {@value #MAX_FAILURES} lần trong {@link #WINDOW} thì tạm khoá đăng nhập
 * của email đó tới khi lần sai cũ nhất hết hạn (429). Chỉ đếm lần sai, đăng nhập đúng thì xoá bộ đếm.
 * Lưu trong bộ nhớ: đủ cho một bản backend; chạy nhiều bản thì chuyển sang Redis/DB.
 * Bổ sung cho giới hạn theo IP ở RateLimitFilter (một IP thử nhiều email, hoặc nhiều IP thử một email).
 */
@Component
public class LoginAttemptGuard {

    static final int MAX_FAILURES = 5;
    static final Duration WINDOW = Duration.ofMinutes(15);
    private static final int MAX_TRACKED = 10_000;

    private final Map<String, Deque<Long>> failures = new ConcurrentHashMap<>();
    private final Clock clock;

    public LoginAttemptGuard() {
        this(Clock.systemUTC());
    }

    LoginAttemptGuard(Clock clock) {
        this.clock = clock;
    }

    public void checkAllowed(String email) {
        Deque<Long> times = failures.get(key(email));
        if (times == null) return;
        long now = clock.millis();
        synchronized (times) {
            prune(times, now);
            if (times.size() >= MAX_FAILURES) {
                long retryAfter = Math.max(1, (times.peekFirst() + WINDOW.toMillis() - now) / 1000);
                throw new TooManyRequestsException("Bạn đã nhập sai mật khẩu hoặc mã xác thực quá nhiều lần. Vui lòng thử lại sau "
                        + Math.max(1, (retryAfter + 59) / 60) + " phút hoặc dùng \"Quên mật khẩu\".", retryAfter);
            }
        }
    }

    public void recordFailure(String email) {
        long now = clock.millis();
        if (failures.size() > MAX_TRACKED) {
            failures.entrySet().removeIf(e -> {
                synchronized (e.getValue()) {
                    prune(e.getValue(), now);
                    return e.getValue().isEmpty();
                }
            });
        }
        Deque<Long> times = failures.computeIfAbsent(key(email), k -> new ArrayDeque<>());
        synchronized (times) {
            prune(times, now);
            times.addLast(now);
        }
    }

    public void reset(String email) {
        failures.remove(key(email));
    }

    private void prune(Deque<Long> times, long now) {
        while (!times.isEmpty() && times.peekFirst() <= now - WINDOW.toMillis()) times.pollFirst();
    }

    private static String key(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }
}
