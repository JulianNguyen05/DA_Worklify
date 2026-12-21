package com.worklify.application.candidate.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;

import java.util.List;

/**
 * Khớp 1:1 với ParsedCvResponse (pydantic) bên backend-ml (app/schemas.py) — field names giữ nguyên
 * snake_case qua @JsonProperty để deserialize thẳng từ response của POST {ML_BASE_URL}/parser/extract
 * và trả nguyên dạng đó cho frontend (mapParsedCvToCvData.js), không cần mapper riêng.
 */
@Data
@JsonInclude(JsonInclude.Include.NON_NULL)
@JsonIgnoreProperties(ignoreUnknown = true)
public class ParsedCvResponse {

    @JsonProperty("raw_text")
    private String rawText;

    private ContactInfoDto contact;

    @JsonProperty("full_name")
    private ExtractedField fullName;

    /** Chức danh ở đầu CV, thường ngay dưới họ tên. */
    @JsonProperty("job_title")
    private ExtractedField jobTitle;

    private ExtractedField location;

    @JsonProperty("date_of_birth")
    private ExtractedField dateOfBirth;

    /** "Nam" hoặc "Nữ". */
    private ExtractedField gender;

    private List<ParsedEducationItem> educations;
    private List<ParsedExperienceItem> experiences;
    private List<ParsedSkillItem> skills;
    private List<ParsedLanguageItem> languages;
    private List<ParsedCertificationItem> certifications;
    private List<ParsedProjectItem> projects;
    private List<ParsedActivityItem> activities;
    private List<ParsedAwardItem> awards;
    private List<String> hobbies;

    @JsonProperty("summary_text")
    private String summaryText;

    /** "RULE_BASED" hoặc "RULE_BASED+LLM" (có nhờ LLM đọc thêm). */
    @JsonProperty("extraction_method")
    private String extractionMethod;

    private List<String> warnings;
}
