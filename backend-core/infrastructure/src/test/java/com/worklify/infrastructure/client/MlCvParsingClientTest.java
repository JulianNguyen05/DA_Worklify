package com.worklify.infrastructure.client;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.worklify.application.common.exception.AiServiceException;
import org.junit.jupiter.api.Test;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThat;

/** Lỗi của backend-ml khi đọc CV: lỗi do file trả lại người dùng, lỗi hệ thống thành 503. */
class MlCvParsingClientTest {

    private final MlCvParsingClient client = new MlCvParsingClient(new RestTemplateBuilder(), new ObjectMapper());

    @Test
    void loiDoFileGiuNguyenMaVaThongBao() {
        RuntimeException ex = client.translate(415, "{\"detail\":\"Chỉ nhận file PDF hoặc ảnh.\"}", "CV");
        assertThat(ex).isInstanceOf(ResponseStatusException.class);
        assertThat(((ResponseStatusException) ex).getStatusCode().value()).isEqualTo(415);
        assertThat(((ResponseStatusException) ex).getReason()).isEqualTo("Chỉ nhận file PDF hoặc ảnh.");
    }

    @Test
    void detailDangMangThiDungCauMacDinh() {
        RuntimeException ex = client.translate(422, "{\"detail\":[{\"loc\":[\"query\",\"llm\"],\"msg\":\"bad\"}]}", "CV");
        assertThat(((ResponseStatusException) ex).getReason()).isEqualTo("Không thể phân tích file CV.");
    }

    @Test
    void saiKhoaNoiBoHoacLoi5xxKhongChuyenNguyenChoClient() {
        // 401 mà chuyển nguyên thì frontend tưởng phiên hết hạn và đăng xuất ứng viên
        assertThat(client.translate(401, "{\"detail\":\"Invalid API key\"}", "CV")).isInstanceOf(AiServiceException.class);
        assertThat(client.translate(403, "", "CV")).isInstanceOf(AiServiceException.class);
        assertThat(client.translate(500, "Internal Server Error", "CV")).isInstanceOf(AiServiceException.class);
    }
}
