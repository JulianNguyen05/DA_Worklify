package com.worklify.application.candidate.service.impl;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class CvUploadValidationTest {

    private static MockMultipartFile file(String name, String content) {
        return new MockMultipartFile("file", name, "application/pdf", content.getBytes(StandardCharsets.US_ASCII));
    }

    @Test
    void acceptsRealPdf() {
        assertThatCode(() -> CandidateServiceImpl.requirePdf(file("cv.pdf", "%PDF-1.7\n...")))
                .doesNotThrowAnyException();
    }

    @Test
    void rejectsNonPdfEvenWithPdfExtension() {
        assertThatThrownBy(() -> CandidateServiceImpl.requirePdf(file("cv.pdf", "<html><script>alert(1)</script>")))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("PDF");
        assertThatThrownBy(() -> CandidateServiceImpl.requirePdf(file("cv.pdf", "%P")))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> CandidateServiceImpl.requirePdf(file("cv.pdf", "")))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void cleansDisplayName() {
        assertThat(CandidateServiceImpl.displayFileName(file("C:\\Users\\a\\CV Nguyễn A.pdf", "%PDF-")))
                .isEqualTo("CV Nguyễn A.pdf");
        assertThat(CandidateServiceImpl.displayFileName(file("../../etc/cv", "%PDF-"))).isEqualTo("cv.pdf");
        assertThat(CandidateServiceImpl.displayFileName(file("", "%PDF-"))).isEqualTo("CV.pdf");
        assertThat(CandidateServiceImpl.displayFileName(file("x".repeat(300) + ".pdf", "%PDF-"))).hasSize(200).endsWith(".pdf");
    }
}
