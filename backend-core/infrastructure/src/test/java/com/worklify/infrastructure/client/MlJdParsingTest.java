package com.worklify.infrastructure.client;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import com.worklify.application.job.dto.ParsedJdResponse;
import org.junit.jupiter.api.Test;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.test.util.ReflectionTestUtils;

import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;

/** Chữ JD dán vào phải tới backend-ml còn nguyên dấu tiếng Việt, và JSON trả về đọc đúng kiểu. */
class MlJdParsingTest {

    @Test
    void guiChuDangUtf8VaDocKetQua() throws Exception {
        AtomicReference<String> received = new AtomicReference<>();
        HttpServer server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        server.createContext("/parser/extract-jd", exchange -> {
            received.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            byte[] body = "{\"title\":\"Kế toán\",\"deadline\":\"2027-01-31\",\"salaryMin\":10,\"warnings\":[],\"moi\":1}"
                    .getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        server.start();
        try {
            MlCvParsingClient client = new MlCvParsingClient(new RestTemplateBuilder(), new ObjectMapper());
            ReflectionTestUtils.setField(client, "mlBaseUrl", "http://127.0.0.1:" + server.getAddress().getPort());
            ReflectionTestUtils.setField(client, "internalApiKey", "k");

            ParsedJdResponse jd = client.extractJd(null, "Mức lương: thỏa thuận");

            assertThat(received.get()).contains("Mức lương: thỏa thuận").contains("name=\"text\"").doesNotContain("filename");
            assertThat(jd.title()).isEqualTo("Kế toán");
            assertThat(jd.deadline()).isEqualTo(LocalDate.of(2027, 1, 31));
            assertThat(jd.salaryMin()).isEqualTo(10);
        } finally {
            server.stop(0);
        }
    }
}
