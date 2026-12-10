package com.worklify.application.common.upload;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class UploadedFilesTest {

    private static MockMultipartFile file(String name, byte[] content) {
        return new MockMultipartFile("file", name, "image/png", content);
    }

    @Test
    void detectsImageTypeFromContentNotName() {
        byte[] png = {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n', 0, 0, 0, 13};
        byte[] jpeg = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 0, 16};
        byte[] webp = "RIFF\0\0\0\0WEBPVP8 ".getBytes(StandardCharsets.ISO_8859_1);

        assertThat(UploadedFiles.requireImage(file("avatar.jpg", png))).isEqualTo("png");
        assertThat(UploadedFiles.requireImage(file("logo.png", jpeg))).isEqualTo("jpg");
        assertThat(UploadedFiles.requireImage(file("x", "GIF89a......".getBytes(StandardCharsets.US_ASCII)))).isEqualTo("gif");
        assertThat(UploadedFiles.requireImage(file("x.webp", webp))).isEqualTo("webp");
    }

    @Test
    void rejectsHtmlSvgAndEmptyFiles() {
        assertThatThrownBy(() -> UploadedFiles.requireImage(file("avatar.png",
                "<html><script>alert(1)</script></html>".getBytes(StandardCharsets.UTF_8))))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> UploadedFiles.requireImage(file("logo.svg",
                "<svg onload=alert(1)>".getBytes(StandardCharsets.UTF_8))))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> UploadedFiles.requireImage(file("a.png", new byte[0])))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void randomNameUsesGivenExtension() {
        assertThat(UploadedFiles.randomName("png")).matches("[0-9a-f-]{36}\\.png");
    }
}
