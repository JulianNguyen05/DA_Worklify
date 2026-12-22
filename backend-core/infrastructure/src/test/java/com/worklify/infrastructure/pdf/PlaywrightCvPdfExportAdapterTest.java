package com.worklify.infrastructure.pdf;

import org.junit.jupiter.api.Test;

import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

/** Chromium xuất PDF chỉ được tải tài nguyên từ trang in và nguồn cho phép (chống SSRF qua nội dung CV). */
class PlaywrightCvPdfExportAdapterTest {

    private final Set<String> allowed = Set.of(
            PlaywrightCvPdfExportAdapter.originOf("http://frontend-app:5173/cv-print"),
            PlaywrightCvPdfExportAdapter.originOf("https://fonts.gstatic.com"));

    @Test
    void choPhepTrangInFontVaDuLieuNhung() {
        assertThat(PlaywrightCvPdfExportAdapter.isAllowedRequest("http://frontend-app:5173/assets/index.js", allowed)).isTrue();
        assertThat(PlaywrightCvPdfExportAdapter.isAllowedRequest("https://fonts.gstatic.com/s/inter.woff2", allowed)).isTrue();
        assertThat(PlaywrightCvPdfExportAdapter.isAllowedRequest("data:image/png;base64,AAAA", allowed)).isTrue();
        assertThat(PlaywrightCvPdfExportAdapter.isAllowedRequest("blob:http://frontend-app:5173/x", allowed)).isTrue();
    }

    @Test
    void chanDichVuNoiBoVaCongKhac() {
        assertThat(PlaywrightCvPdfExportAdapter.isAllowedRequest("http://backend-ml:8000/health", allowed)).isFalse();
        assertThat(PlaywrightCvPdfExportAdapter.isAllowedRequest("http://mailpit:8025/view/latest", allowed)).isFalse();
        // Cùng máy nhưng khác cổng là origin khác
        assertThat(PlaywrightCvPdfExportAdapter.isAllowedRequest("http://frontend-app:8025/", allowed)).isFalse();
        assertThat(PlaywrightCvPdfExportAdapter.isAllowedRequest("file:///etc/passwd", allowed)).isFalse();
        assertThat(PlaywrightCvPdfExportAdapter.isAllowedRequest("not a url", allowed)).isFalse();
        assertThat(PlaywrightCvPdfExportAdapter.isAllowedRequest(null, allowed)).isFalse();
    }

    @Test
    void originGhiRoCongMacDinh() {
        assertThat(PlaywrightCvPdfExportAdapter.originOf("https://Fonts.GStatic.com/a")).isEqualTo("https://fonts.gstatic.com:443");
        assertThat(PlaywrightCvPdfExportAdapter.originOf("http://localhost/x")).isEqualTo("http://localhost:80");
        assertThat(PlaywrightCvPdfExportAdapter.originOf("ftp://x")).isNull();
    }
}
