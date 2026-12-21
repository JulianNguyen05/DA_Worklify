package com.worklify.application.candidate.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;

@Data
@JsonInclude(JsonInclude.Include.NON_NULL)
@JsonIgnoreProperties(ignoreUnknown = true)
public class ParsedExperienceItem {
    @JsonProperty("job_title")
    private ExtractedField jobTitle;

    private ExtractedField company;

    @JsonProperty("start_date")
    private ExtractedField startDate;

    @JsonProperty("end_date")
    private ExtractedField endDate;

    /** Các dòng mô tả, đã bỏ tên công ty, chức danh và thời gian. */
    private String description;

    @JsonProperty("raw_text")
    private String rawText;
}
