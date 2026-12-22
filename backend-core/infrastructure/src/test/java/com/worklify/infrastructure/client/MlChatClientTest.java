package com.worklify.infrastructure.client;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import com.worklify.application.chat.dto.ChatAnalysis;
import com.worklify.application.chat.dto.ChatReplyRequest;
import com.worklify.application.common.exception.AiServiceException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.test.util.ReflectionTestUtils;

import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Gọi backend-ml giả (HttpServer của JDK) để kiểm tra cách đọc stream NDJSON và xử lý lỗi. */
class MlChatClientTest {

    private HttpServer server;
    private MlChatClient client;
    private final AtomicReference<String> replyBody = new AtomicReference<>("");
    private final AtomicReference<Integer> replyStatus = new AtomicReference<>(200);
    private final AtomicReference<String> seenApiKey = new AtomicReference<>();
    private final AtomicReference<String> seenRequest = new AtomicReference<>();
    private final java.util.concurrent.atomic.AtomicBoolean hangAfterFirstDelta = new java.util.concurrent.atomic.AtomicBoolean(false);

    @BeforeEach
    void start() throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/agent/chat/reply", ex -> {
            seenApiKey.set(ex.getRequestHeaders().getFirst("X-Internal-Api-Key"));
            seenRequest.set(new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            if (hangAfterFirstDelta.get()) {
                // Gửi header + một đoạn rồi im lặng (backend-ml treo giữa chừng)
                ex.sendResponseHeaders(200, 0);
                OutputStream out = ex.getResponseBody();
                out.write("{\"delta\":\"Xin \"}\n".getBytes(StandardCharsets.UTF_8));
                out.flush();
                try {
                    Thread.sleep(15_000);
                } catch (InterruptedException ignored) {
                    Thread.currentThread().interrupt();
                }
                ex.close();
                return;
            }
            byte[] body = replyBody.get().getBytes(StandardCharsets.UTF_8);
            ex.sendResponseHeaders(replyStatus.get(), body.length == 0 ? -1 : body.length);
            if (body.length > 0) {
                try (OutputStream out = ex.getResponseBody()) {
                    out.write(body);
                }
            }
            ex.close();
        });
        server.createContext("/agent/chat/analyze", ex -> {
            byte[] body = "{\"intent\":\"JOB_SEARCH\",\"keywords\":[\"Java\"],\"location\":\"Hà Nội\",\"workType\":null,\"salaryMin\":20,\"salaryMax\":null}"
                    .getBytes(StandardCharsets.UTF_8);
            ex.getResponseHeaders().add("Content-Type", "application/json");
            ex.sendResponseHeaders(200, body.length);
            try (OutputStream out = ex.getResponseBody()) {
                out.write(body);
            }
        });
        server.start();

        client = new MlChatClient(new RestTemplateBuilder(), new ObjectMapper());
        ReflectionTestUtils.setField(client, "mlBaseUrl", "http://127.0.0.1:" + server.getAddress().getPort());
        ReflectionTestUtils.setField(client, "internalApiKey", "test-key");
        ReflectionTestUtils.setField(client, "replyOpenTimeoutSeconds", 5L);
        ReflectionTestUtils.setField(client, "replyIdleTimeoutSeconds", 30L);
    }

    @AfterEach
    void stop() {
        server.stop(0);
    }

    private static ChatReplyRequest request() {
        return ChatReplyRequest.builder().role("CANDIDATE").message("xin chào").intent("GUIDE").build();
    }

    @Test
    void analyzeParsesCamelCaseResponse() {
        ChatAnalysis analysis = client.analyze("việc Java ở Hà Nội", "CANDIDATE");
        assertThat(analysis.getIntent()).isEqualTo("JOB_SEARCH");
        assertThat(analysis.getKeywords()).containsExactly("Java");
        assertThat(analysis.getLocation()).isEqualTo("Hà Nội");
        assertThat(analysis.getSalaryMin()).isEqualTo(20);
    }

    @Test
    void streamStalledAfterHeadersIsCutAfterIdleTimeout() {
        hangAfterFirstDelta.set(true);
        ReflectionTestUtils.setField(client, "replyIdleTimeoutSeconds", 1L);
        List<String> deltas = new ArrayList<>();
        long start = System.nanoTime();

        assertThatThrownBy(() -> client.streamReply(request(), deltas::add))
                .isInstanceOf(AiServiceException.class)
                .hasMessageContaining("quá lâu");
        assertThat(deltas).containsExactly("Xin ");
        assertThat(java.time.Duration.ofNanos(System.nanoTime() - start)).isLessThan(java.time.Duration.ofSeconds(8));
        // Luồng gọi (luồng Tomcat) không còn cờ interrupt sau khi bị ngắt
        assertThat(Thread.currentThread().isInterrupted()).isFalse();
    }

    @Test
    void streamsDeltasUntilDone() {
        replyBody.set("{\"delta\":\"Xin \"}\n\n{\"delta\":\"chào\"}\n{\"done\":true}\n");
        List<String> deltas = new ArrayList<>();
        client.streamReply(request(), deltas::add);

        assertThat(deltas).containsExactly("Xin ", "chào");
        assertThat(seenApiKey.get()).isEqualTo("test-key");
        // DTO gửi sang ML không được có null (Pydantic không nhận null cho field danh sách)
        assertThat(seenRequest.get()).doesNotContain("null").contains("\"message\":\"xin chào\"");
    }

    @Test
    void errorLineBecomesAiServiceException() {
        replyBody.set("{\"delta\":\"Một \"}\n{\"error\":\"Trợ lý AI bị gián đoạn\"}\n");
        List<String> deltas = new ArrayList<>();
        assertThatThrownBy(() -> client.streamReply(request(), deltas::add))
                .isInstanceOf(AiServiceException.class).hasMessageContaining("gián đoạn");
        assertThat(deltas).containsExactly("Một ");
    }

    @Test
    void streamEndingWithoutDoneIsAnError() {
        replyBody.set("{\"delta\":\"cụt\"}\n");
        assertThatThrownBy(() -> client.streamReply(request(), d -> { }))
                .isInstanceOf(AiServiceException.class);
    }

    @Test
    void ml503MeansLlmDown() {
        replyStatus.set(503);
        replyBody.set("{\"detail\":\"Ollama chưa chạy\"}");
        assertThatThrownBy(() -> client.streamReply(request(), d -> { }))
                .isInstanceOf(AiServiceException.class).hasMessageContaining("LLM");
    }

    @Test
    void exceptionFromListenerStopsStream() {
        replyBody.set("{\"delta\":\"a\"}\n{\"delta\":\"b\"}\n{\"done\":true}\n");
        List<String> deltas = new ArrayList<>();
        assertThatThrownBy(() -> client.streamReply(request(), d -> {
            deltas.add(d);
            throw new IllegalStateException("client đóng");
        })).isInstanceOf(IllegalStateException.class);
        assertThat(deltas).containsExactly("a");
    }
}
