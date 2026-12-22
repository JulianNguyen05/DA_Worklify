package com.worklify.infrastructure.client;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.worklify.application.chat.dto.ChatAnalysis;
import com.worklify.application.chat.dto.ChatReplyRequest;
import com.worklify.application.chat.port.ChatAgentPort;
import com.worklify.application.common.exception.AiServiceException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.Consumer;

/**
 * Chatbot ở backend-ml: POST /agent/chat/analyze (nhanh, JSON) và POST /agent/chat/reply
 * (NDJSON, mỗi dòng {"delta": "..."}, kết thúc bằng {"done": true} hoặc {"error": "..."}).
 * Stream đọc bằng java.net.http vì RestTemplate đọc hết body rồi mới trả về.
 */
@Slf4j
@Component
public class MlChatClient implements ChatAgentPort {

    private final RestTemplate restTemplate;
    private final HttpClient httpClient;
    private final ObjectMapper objectMapper;

    @Value("${worklify.ml.base-url}")
    private String mlBaseUrl;

    @Value("${worklify.internal.api-key:local-dev-only-change-me}")
    private String internalApiKey;

    /** Thời gian chờ backend-ml mở được stream (Ollama nạp model lần đầu có thể mất vài chục giây). */
    @Value("${worklify.chat.reply-open-timeout-seconds:180}")
    private long replyOpenTimeoutSeconds;

    /**
     * Thời gian tối đa giữa hai dòng của stream. HttpRequest.timeout chỉ áp tới lúc nhận header; sau đó nếu
     * backend-ml treo, luồng request sẽ đợi mãi và giữ một slot chatbot. Quá mốc này thì ngắt đọc.
     */
    @Value("${worklify.chat.reply-idle-timeout-seconds:120}")
    private long replyIdleTimeoutSeconds;

    private static final ScheduledExecutorService WATCHDOG = Executors.newSingleThreadScheduledExecutor(r -> {
        Thread t = new Thread(r, "chat-stream-watchdog");
        t.setDaemon(true);
        return t;
    });

    public MlChatClient(RestTemplateBuilder builder, ObjectMapper objectMapper) {
        this.restTemplate = builder
                .setConnectTimeout(Duration.ofSeconds(5))
                .setReadTimeout(Duration.ofSeconds(15))
                .build();
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(5))
                .version(HttpClient.Version.HTTP_1_1)
                .build();
        this.objectMapper = objectMapper;
    }

    @Override
    public ChatAnalysis analyze(String message, String role) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("X-Internal-Api-Key", internalApiKey);
        try {
            return restTemplate.postForObject(mlBaseUrl + "/agent/chat/analyze",
                    new HttpEntity<>(Map.of("message", message, "role", role), headers), ChatAnalysis.class);
        } catch (RestClientException ex) {
            throw new AiServiceException("Không phân tích được câu hỏi.", ex);
        }
    }

    @Override
    public void streamReply(ChatReplyRequest request, Consumer<String> onDelta) {
        HttpResponse<InputStream> response = open(request);
        InputStream body = response.body();
        Thread readerThread = Thread.currentThread();
        long idleNanos = Duration.ofSeconds(Math.max(1, replyIdleTimeoutSeconds)).toNanos();
        AtomicLong lastActivity = new AtomicLong(System.nanoTime());
        AtomicBoolean timedOut = new AtomicBoolean(false);
        Object guard = new Object();
        boolean[] reading = {true};
        long checkMs = Math.max(200, Math.min(5_000, idleNanos / 1_000_000 / 4));
        // Quá lâu không có dòng mới: ngắt luồng đang đọc (đọc stream của HttpClient dừng được khi bị interrupt)
        // và đóng stream. Khoá guard để không interrupt nhầm luồng sau khi đã đọc xong.
        ScheduledFuture<?> watchdog = WATCHDOG.scheduleAtFixedRate(() -> {
            synchronized (guard) {
                if (reading[0] && System.nanoTime() - lastActivity.get() > idleNanos) {
                    timedOut.set(true);
                    readerThread.interrupt();
                    closeQuietly(body);
                }
            }
        }, checkMs, checkMs, TimeUnit.MILLISECONDS);
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(body, StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) {
                lastActivity.set(System.nanoTime());
                if (line.isBlank()) {
                    continue;
                }
                JsonNode node = objectMapper.readTree(line);
                if (node.hasNonNull("delta")) {
                    onDelta.accept(node.get("delta").asText());
                } else if (node.hasNonNull("error")) {
                    throw new AiServiceException(node.get("error").asText("Trợ lý AI bị gián đoạn, vui lòng thử lại."));
                } else if (node.path("done").asBoolean(false)) {
                    return;
                }
            }
            throw new AiServiceException("Trợ lý AI bị gián đoạn, vui lòng thử lại.");
        } catch (IOException ex) {
            if (timedOut.get()) {
                log.warn("backend-ml không gửi thêm chữ nào sau {} giây, ngắt câu trả lời chatbot", replyIdleTimeoutSeconds);
                throw new AiServiceException("Trợ lý AI phản hồi quá lâu, vui lòng thử lại.", ex);
            }
            log.warn("Mất kết nối backend-ml khi đang nhận câu trả lời chatbot: {}", ex.getMessage());
            throw new AiServiceException("Trợ lý AI bị gián đoạn, vui lòng thử lại.", ex);
        } finally {
            synchronized (guard) {
                reading[0] = false;
            }
            watchdog.cancel(false);
            if (timedOut.get()) {
                Thread.interrupted(); // xoá cờ interrupt do watchdog đặt, trả luồng Tomcat về trạng thái sạch
            }
        }
    }

    private static void closeQuietly(InputStream in) {
        try {
            in.close();
        } catch (IOException ignored) {
            // đang huỷ stream, không cần báo
        }
    }

    private HttpResponse<InputStream> open(ChatReplyRequest request) {
        HttpResponse<InputStream> response;
        try {
            HttpRequest httpRequest = HttpRequest.newBuilder(URI.create(mlBaseUrl + "/agent/chat/reply"))
                    .timeout(Duration.ofSeconds(replyOpenTimeoutSeconds))
                    .header("Content-Type", "application/json")
                    .header("Accept", "application/x-ndjson")
                    .header("X-Internal-Api-Key", internalApiKey)
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(request), StandardCharsets.UTF_8))
                    .build();
            response = httpClient.send(httpRequest, HttpResponse.BodyHandlers.ofInputStream());
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new AiServiceException("Trợ lý AI bị gián đoạn, vui lòng thử lại.", ex);
        } catch (IOException ex) {
            log.error("Không kết nối được backend-ml tại {}", mlBaseUrl, ex);
            throw new AiServiceException("Dịch vụ AI đang không hoạt động, vui lòng thử lại sau.", ex);
        }

        int status = response.statusCode();
        if (status >= 400) {
            String body = readQuietly(response.body());
            log.warn("backend-ml trả lỗi khi trả lời chatbot: {} - {}", status, body);
            if (status == 503) {
                // Ollama chưa chạy hoặc chưa tải model
                throw new AiServiceException("Trợ lý AI (LLM) đang không hoạt động, vui lòng thử lại sau.");
            }
            throw new AiServiceException("Trợ lý AI không trả lời được lúc này, vui lòng thử lại sau.");
        }
        return response;
    }

    private static String readQuietly(InputStream in) {
        try (in) {
            String text = new String(in.readNBytes(500), StandardCharsets.UTF_8);
            return text.replaceAll("\\s+", " ");
        } catch (IOException e) {
            return "";
        }
    }
}
