package com.worklify.infrastructure.client;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.worklify.application.candidate.dto.ParsedCvResponse;
import com.worklify.application.common.exception.AiServiceException;
import com.worklify.application.common.port.CvParsingMode;
import com.worklify.application.common.port.CvParsingPort;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.*;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.time.Duration;

/**
 * Gọi sang backend-ml POST /parser/extract (đọc CV từ file PDF/ảnh), xác thực bằng header
 * X-Internal-Api-Key như các endpoint ML khác.
 */
@Slf4j
@Component
public class MlCvParsingClient implements CvParsingPort {

    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;

    @Value("${worklify.ml.base-url}")
    private String mlBaseUrl;

    @Value("${worklify.internal.api-key:local-dev-only-change-me}")
    private String internalApiKey;

    public MlCvParsingClient(RestTemplateBuilder builder, ObjectMapper objectMapper) {
        // Timeout dài hơn các call nội bộ khác: OCR ảnh/PDF scan mất vài giây, nhờ LLM (Ollama chạy CPU) đọc
        // thêm có thể tới 1-2 phút. backend-ml tự dừng chờ LLM sau CV_PARSER_LLM_TIMEOUT_SECONDS (150 giây) và
        // trả kết quả của bộ luật, nên read timeout ở đây phải dài hơn mốc đó.
        this.restTemplate = builder
                .setConnectTimeout(Duration.ofSeconds(5))
                .setReadTimeout(Duration.ofSeconds(180))
                .build();
        this.objectMapper = objectMapper;
    }

    @Override
    public ParsedCvResponse extractCv(MultipartFile file, CvParsingMode mode) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.MULTIPART_FORM_DATA);
        headers.set("X-Internal-Api-Key", internalApiKey);

        MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
        body.add("file", toResource(file));

        HttpEntity<MultiValueMap<String, Object>> requestEntity = new HttpEntity<>(body, headers);

        try {
            ParsedCvResponse response = restTemplate.postForObject(
                    mlBaseUrl + "/parser/extract?llm=" + mode.apiValue(), requestEntity, ParsedCvResponse.class);

            if (response == null) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                        "Không nhận được phản hồi từ dịch vụ phân tích CV.");
            }
            return response;

        } catch (HttpStatusCodeException ex) {
            throw translate(ex.getStatusCode().value(), ex.getResponseBodyAsString());
        } catch (RestClientException ex) {
            log.error("Lỗi khi gọi backend-ml /parser/extract", ex);
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                    "Không thể phân tích CV lúc này, vui lòng thử lại sau.", ex);
        }
    }

    /**
     * Lỗi do file (400 không đọc được, 413 quá lớn, 415 sai định dạng, 422 sai tham số) trả lại đúng mã kèm
     * {"detail": "..."} của FastAPI để frontend hiện cho người dùng. Lỗi khác (401/403 sai khoá nội bộ, 5xx) là
     * lỗi phía hệ thống: đổi thành AiServiceException (503) để không lộ chi tiết và không làm frontend đăng xuất
     * người dùng (frontend xoá phiên khi gặp 401).
     */
    RuntimeException translate(int status, String responseBody) {
        if (status == 400 || status == 413 || status == 415 || status == 422) {
            log.warn("backend-ml từ chối file CV: {} - {}", status, responseBody);
            return new ResponseStatusException(HttpStatus.valueOf(status), extractDetailMessage(responseBody));
        }
        log.error("backend-ml /parser/extract lỗi {}: {}", status, responseBody);
        return new AiServiceException("Dịch vụ đọc CV đang gặp sự cố, vui lòng thử lại sau.");
    }

    private String extractDetailMessage(String responseBody) {
        String fallback = "Không thể phân tích file CV.";
        try {
            JsonNode detail = objectMapper.readTree(responseBody).get("detail");
            // 422 của FastAPI có detail là mảng lỗi kiểm tra, không phải câu hiển thị được
            return detail != null && detail.isTextual() && !detail.asText().isBlank() ? detail.asText() : fallback;
        } catch (Exception e) {
            return fallback;
        }
    }

    private ByteArrayResource toResource(MultipartFile file) {
        try {
            byte[] bytes = file.getBytes();
            return new ByteArrayResource(bytes) {
                @Override
                public String getFilename() {
                    return file.getOriginalFilename();
                }
            };
        } catch (IOException e) {
            throw new RuntimeException("Không đọc được nội dung file tải lên.", e);
        }
    }
}