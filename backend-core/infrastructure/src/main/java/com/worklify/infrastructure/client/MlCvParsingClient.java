package com.worklify.infrastructure.client;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.worklify.application.candidate.dto.ParsedCvResponse;
import com.worklify.application.common.exception.AiServiceException;
import com.worklify.application.common.port.CvParsingMode;
import com.worklify.application.common.port.CvParsingPort;
import com.worklify.application.common.port.JdParsingPort;
import com.worklify.application.job.dto.ParsedJdResponse;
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
import java.nio.charset.StandardCharsets;
import java.time.Duration;

/**
 * Gọi sang backend-ml POST /parser/extract (đọc CV từ file PDF/ảnh) và /parser/extract-jd (đọc JD), xác thực bằng header
 * X-Internal-Api-Key như các endpoint ML khác.
 */
@Slf4j
@Component
public class MlCvParsingClient implements CvParsingPort, JdParsingPort {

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
        MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
        body.add("file", toResource(file));
        return post("/parser/extract?llm=" + mode.apiValue(), body, ParsedCvResponse.class, "CV");
    }

    @Override
    public ParsedJdResponse extractJd(MultipartFile file, String text) {
        MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
        if (file != null) {
            body.add("file", toResource(file));
        } else {
            // Ghi rõ UTF-8: phần chữ của multipart mặc định là ISO-8859-1, mất dấu tiếng Việt
            HttpHeaders textHeaders = new HttpHeaders();
            textHeaders.setContentType(new MediaType(MediaType.TEXT_PLAIN, StandardCharsets.UTF_8));
            body.add("text", new HttpEntity<>(text, textHeaders));
        }
        return post("/parser/extract-jd", body, ParsedJdResponse.class, "JD");
    }

    /** @param document tên loại tài liệu trong thông báo lỗi: CV hoặc JD */
    private <T> T post(String path, MultiValueMap<String, Object> body, Class<T> type, String document) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.MULTIPART_FORM_DATA);
        headers.set("X-Internal-Api-Key", internalApiKey);
        HttpEntity<MultiValueMap<String, Object>> requestEntity = new HttpEntity<>(body, headers);

        try {
            T response = restTemplate.postForObject(mlBaseUrl + path, requestEntity, type);

            if (response == null) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                        "Không nhận được phản hồi từ dịch vụ phân tích " + document + ".");
            }
            return response;

        } catch (HttpStatusCodeException ex) {
            throw translate(ex.getStatusCode().value(), ex.getResponseBodyAsString(), document);
        } catch (RestClientException ex) {
            log.error("Lỗi khi gọi backend-ml {}", path, ex);
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                    "Không thể phân tích " + document + " lúc này, vui lòng thử lại sau.", ex);
        }
    }

    /**
     * Lỗi do file (400 không đọc được, 413 quá lớn, 415 sai định dạng, 422 sai tham số) trả lại đúng mã kèm
     * {"detail": "..."} của FastAPI để frontend hiện cho người dùng. Lỗi khác (401/403 sai khoá nội bộ, 5xx) là
     * lỗi phía hệ thống: đổi thành AiServiceException (503) để không lộ chi tiết và không làm frontend đăng xuất
     * người dùng (frontend xoá phiên khi gặp 401).
     */
    RuntimeException translate(int status, String responseBody, String document) {
        if (status == 400 || status == 413 || status == 415 || status == 422) {
            log.warn("backend-ml từ chối file {}: {} - {}", document, status, responseBody);
            return new ResponseStatusException(HttpStatus.valueOf(status), extractDetailMessage(responseBody, document));
        }
        log.error("backend-ml lỗi {} khi đọc {}: {}", status, document, responseBody);
        return new AiServiceException("Dịch vụ đọc " + document + " đang gặp sự cố, vui lòng thử lại sau.");
    }

    private String extractDetailMessage(String responseBody, String document) {
        String fallback = "Không thể phân tích file " + document + ".";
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