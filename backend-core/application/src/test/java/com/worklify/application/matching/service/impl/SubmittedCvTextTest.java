package com.worklify.application.matching.service.impl;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class SubmittedCvTextTest {

    private static final String CV = """
            {"data": {"personalInfo": {"fullName": "Trần Thị Lan", "jobTitle": "Fresher Java Developer"},
              "objective": [{"description": "<p>Mong muốn làm <b>Backend</b></p>"}],
              "skills": [{"name": "Java"}, {"name": "Spring Boot"}, {"name": "Java"}],
              "experience": [{"role": "Thực tập sinh", "company": "Sóng Việt", "description": "Viết API"}],
              "hobbies": [{"description": "Bóng đá"}],
              "certifications": [{"name": "TOEIC 750"}]},
             "layout": {"activeRows": [{"leftItems": ["objective", "skills"], "rightItems": ["experience"]}],
                        "unusedItems": ["certifications"]}}
            """;

    @Test
    void docMucDangHienThiVaBoHtml() {
        SubmittedCvText.Content c = SubmittedCvText.read(CV).orElseThrow();
        assertThat(c.fullName()).isEqualTo("Trần Thị Lan");
        assertThat(c.skills()).containsExactly("Java", "Spring Boot");
        assertThat(c.text())
                .contains("Fresher Java Developer", "Mong muốn làm Backend", "Thực tập sinh - Sóng Việt: Viết API")
                .doesNotContain("<p>", "<b>")
                // Mục đã gỡ khỏi CV (unusedItems) không được chấm
                .doesNotContain("TOEIC");
    }

    @Test
    void duLieuHongHoacRongThiDungHoSoOnline() {
        assertThat(SubmittedCvText.read(null)).isEmpty();
        assertThat(SubmittedCvText.read("không phải json")).isEmpty();
        assertThat(SubmittedCvText.read("{\"data\": {}}")).isEmpty();
    }
}
