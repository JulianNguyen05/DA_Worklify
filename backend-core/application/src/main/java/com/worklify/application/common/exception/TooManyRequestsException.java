package com.worklify.application.common.exception;

import lombok.Getter;

/** Thử quá nhiều lần trong thời gian ngắn → HTTP 429 kèm header Retry-After. */
@Getter
public class TooManyRequestsException extends RuntimeException {
    private final long retryAfterSeconds;

    public TooManyRequestsException(String message, long retryAfterSeconds) {
        super(message);
        this.retryAfterSeconds = retryAfterSeconds;
    }
}
