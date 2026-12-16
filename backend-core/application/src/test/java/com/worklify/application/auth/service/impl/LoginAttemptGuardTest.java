package com.worklify.application.auth.service.impl;

import com.worklify.application.common.exception.TooManyRequestsException;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class LoginAttemptGuardTest {

    private final AtomicReference<Instant> now = new AtomicReference<>(Instant.parse("2026-12-15T08:00:00Z"));
    private final Clock clock = new Clock() {
        @Override public ZoneOffset getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(java.time.ZoneId zone) { return this; }
        @Override public Instant instant() { return now.get(); }
    };
    private final LoginAttemptGuard guard = new LoginAttemptGuard(clock);

    @Test
    void blocksAfterFiveFailuresCaseInsensitiveAndUnblocksWhenWindowPasses() {
        for (int i = 0; i < 5; i++) guard.recordFailure("A@x.test");
        assertThatThrownBy(() -> guard.checkAllowed("a@x.test"))
                .isInstanceOf(TooManyRequestsException.class)
                .satisfies(e -> assertThat(((TooManyRequestsException) e).getRetryAfterSeconds()).isEqualTo(900));
        assertThatCode(() -> guard.checkAllowed("b@x.test")).doesNotThrowAnyException();

        now.set(now.get().plus(Duration.ofMinutes(15)));
        assertThatCode(() -> guard.checkAllowed("a@x.test")).doesNotThrowAnyException();
    }

    @Test
    void resetClearsFailures() {
        for (int i = 0; i < 5; i++) guard.recordFailure("a@x.test");
        guard.reset("a@x.test");
        assertThatCode(() -> guard.checkAllowed("a@x.test")).doesNotThrowAnyException();
    }
}
