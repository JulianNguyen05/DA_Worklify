package com.worklify.application.candidate.dto;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.worklify.application.common.port.CvParsingMode;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * ParsedCvResponse đọc thẳng JSON snake_case của backend-ml /parser/extract và trả nguyên dạng đó cho
 * frontend (mapParsedCvToCvData.js), nên tên trường hai đầu phải khớp.
 */
class ParsedCvResponseJsonTest {

    private final ObjectMapper mapper = new ObjectMapper();

    private static final String ML_JSON = """
            {
              "raw_text": "NGUYỄN VĂN AN ...",
              "contact": {"email": {"value": "an@example.com", "confidence": 0.95, "source": "RULE_BASED"}},
              "full_name": {"value": "Nguyễn Văn An", "confidence": 0.7, "source": "RULE_BASED"},
              "job_title": {"value": "Lập trình viên Backend", "confidence": 0.8, "source": "RULE_BASED"},
              "date_of_birth": {"value": "15/08/1999", "confidence": 0.85, "source": "RULE_BASED"},
              "gender": {"value": "Nam", "confidence": 0.85, "source": "RULE_BASED"},
              "educations": [{"school": {"value": "Đại học Bách khoa", "confidence": 0.8},
                              "gpa": {"value": "3.2/4", "confidence": 0.85}, "description": "", "raw_text": ""}],
              "experiences": [{"company": {"value": "Công ty ABC", "confidence": 0.8},
                               "start_date": {"value": "03/2022", "confidence": 0.85},
                               "description": "Xây dựng REST API", "raw_text": "..."}],
              "skills": [{"name": "Java", "matched_skill_id": null, "confidence": 0.9}],
              "languages": [{"name": {"value": "Tiếng Anh", "confidence": 0.8}, "level": {"value": "TOEIC 850", "confidence": 0.7}}],
              "certifications": [{"name": {"value": "AWS Cloud Practitioner", "confidence": 0.7}, "issuer": null,
                                  "date": {"value": "2023", "confidence": 0.8}}],
              "projects": [{"name": {"value": "Quản lý kho", "confidence": 0.6}, "role": null,
                            "start_date": null, "end_date": null, "description": "Thiết kế API"}],
              "activities": [{"organization": {"value": "CLB Tin học", "confidence": 0.8},
                              "role": {"value": "Trưởng ban", "confidence": 0.8}, "description": ""}],
              "awards": [{"title": {"value": "Giải Nhì Olympic", "confidence": 0.7}}],
              "hobbies": ["Đọc sách"],
              "summary_text": "Kỹ sư backend",
              "extraction_method": "RULE_BASED+LLM",
              "warnings": [],
              "field_from_newer_ml": 1
            }
            """;

    @Test
    void readsAllSectionsFromMlJson() throws Exception {
        ParsedCvResponse cv = mapper.readValue(ML_JSON, ParsedCvResponse.class);

        assertThat(cv.getJobTitle().getValue()).isEqualTo("Lập trình viên Backend");
        assertThat(cv.getDateOfBirth().getValue()).isEqualTo("15/08/1999");
        assertThat(cv.getGender().getValue()).isEqualTo("Nam");
        assertThat(cv.getEducations().get(0).getGpa().getValue()).isEqualTo("3.2/4");
        assertThat(cv.getExperiences().get(0).getDescription()).isEqualTo("Xây dựng REST API");
        assertThat(cv.getLanguages().get(0).getLevel().getValue()).isEqualTo("TOEIC 850");
        assertThat(cv.getCertifications().get(0).getDate().getValue()).isEqualTo("2023");
        assertThat(cv.getProjects().get(0).getDescription()).isEqualTo("Thiết kế API");
        assertThat(cv.getActivities().get(0).getRole().getValue()).isEqualTo("Trưởng ban");
        assertThat(cv.getAwards().get(0).getTitle().getValue()).isEqualTo("Giải Nhì Olympic");
        assertThat(cv.getHobbies()).containsExactly("Đọc sách");
        assertThat(cv.getExtractionMethod()).isEqualTo("RULE_BASED+LLM");
    }

    @Test
    void writesSnakeCaseForFrontendAndOmitsNulls() throws Exception {
        ParsedCvResponse cv = mapper.readValue(ML_JSON, ParsedCvResponse.class);
        JsonNode json = mapper.readTree(mapper.writeValueAsString(cv));

        assertThat(json.path("job_title").path("value").asText()).isEqualTo("Lập trình viên Backend");
        assertThat(json.path("experiences").get(0).path("start_date").path("value").asText()).isEqualTo("03/2022");
        assertThat(json.path("extraction_method").asText()).isEqualTo("RULE_BASED+LLM");
        assertThat(json.path("certifications").get(0).has("issuer")).isFalse();
        assertThat(json.has("location")).isFalse();
    }

    @Test
    void parsingModeAcceptsOnlyKnownValues() {
        assertThat(CvParsingMode.parse(null)).isEqualTo(CvParsingMode.AUTO);
        assertThat(CvParsingMode.parse(" On ")).isEqualTo(CvParsingMode.ON);
        assertThat(CvParsingMode.OFF.apiValue()).isEqualTo("off");
        assertThatThrownBy(() -> CvParsingMode.parse("always"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("auto, on hoặc off");
    }
}
