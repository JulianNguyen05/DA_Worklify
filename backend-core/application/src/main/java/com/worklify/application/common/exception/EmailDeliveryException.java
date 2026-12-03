package com.worklify.application.common.exception;

/** Không gửi được email (máy chủ SMTP tắt, sai cấu hình...). GlobalExceptionHandler trả 503. */
public class EmailDeliveryException extends RuntimeException {
    public EmailDeliveryException(String message, Throwable cause) { super(message, cause); }
}
