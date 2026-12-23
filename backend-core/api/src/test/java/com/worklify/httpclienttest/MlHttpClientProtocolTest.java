package com.worklify.httpclienttest;

import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.Test;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.autoconfigure.http.client.HttpClientAutoConfiguration;
import org.springframework.boot.autoconfigure.web.client.RestTemplateAutoConfiguration;
import org.springframework.boot.test.context.ConfigDataApplicationContextInitializer;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.boot.web.client.RestTemplateBuilder;

import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Các client gọi backend-ml không được xin nâng cấp lên HTTP/2 (header Upgrade: h2c): uvicorn trả 400 và mọi tính năng AI
 * hỏng. Kiểm tra với application.yml thật vì đây là cấu hình, test của từng client dùng server giả nên không thấy.
 */
class MlHttpClientProtocolTest {

    @Test
    void khongXinNangCapHttp2() throws Exception {
        AtomicReference<String> upgrade = new AtomicReference<>("chưa có request");
        HttpServer server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        server.createContext("/", exchange -> {
            upgrade.set(exchange.getRequestHeaders().getFirst("Upgrade"));
            exchange.sendResponseHeaders(200, 2);
            exchange.getResponseBody().write("ok".getBytes());
            exchange.close();
        });
        server.start();
        try {
            new ApplicationContextRunner()
                    .withInitializer(new ConfigDataApplicationContextInitializer())
                    .withConfiguration(AutoConfigurations.of(HttpClientAutoConfiguration.class, RestTemplateAutoConfiguration.class))
                    .run(context -> {
                        String url = "http://127.0.0.1:" + server.getAddress().getPort() + "/";
                        assertThat(context.getBean(RestTemplateBuilder.class).build().postForObject(url, "x", String.class))
                                .isEqualTo("ok");
                        assertThat(upgrade.get()).isNull();
                    });
        } finally {
            server.stop(0);
        }
    }
}
