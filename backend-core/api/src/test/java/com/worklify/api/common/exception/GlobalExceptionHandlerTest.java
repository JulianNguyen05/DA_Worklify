package com.worklify.api.common.exception;

import com.worklify.api.common.response.ApiResponse;
import com.worklify.application.common.exception.AiServiceException;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThat;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    void loiCoSanMaHttpGiuNguyenMaVaThongDiep() {
        ResponseEntity<ApiResponse<Void>> resp = handler.handleResponseStatusException(
                new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "File CV vượt quá 10MB."));
        assertThat(resp.getStatusCode().value()).isEqualTo(413);
        assertThat(resp.getBody().getCode()).isEqualTo(413);
        assertThat(resp.getBody().getMessage()).isEqualTo("File CV vượt quá 10MB.");
    }

    @Test
    void loiHeThongKhongLoNoiDungException() {
        ApiResponse<Void> body = handler.handleGeneralException(new RuntimeException("SELECT * FROM users"));
        assertThat(body.getCode()).isEqualTo(500);
        assertThat(body.getMessage()).doesNotContain("SELECT");
    }

    @Test
    void loiDichVuAiTraVe503() {
        ApiResponse<Void> body = handler.handleAiServiceException(new AiServiceException("Dịch vụ AI đang tắt"));
        assertThat(body.getCode()).isEqualTo(503);
        assertThat(body.getMessage()).isEqualTo("Dịch vụ AI đang tắt");
    }
}
