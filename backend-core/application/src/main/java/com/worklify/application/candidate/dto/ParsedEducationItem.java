package com.worklify.application.candidate.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;

@Data
@JsonInclude(JsonInclude.Include.NON_NULL)
@JsonIgnoreProperties(ignoreUnknown = true)
public class ParsedEducationItem {
    private ExtractedField school;
    private ExtractedField degree;

    @JsonProperty("start_date")
    private ExtractedField startDate;

    @JsonProperty("end_date")
    private ExtractedField endDate;

    private ExtractedField gpa;

    /** Các dòng mô tả, đã bỏ tên trường, bằng cấp, thời gian và GPA. */
    private String description;

    @JsonProperty("raw_text")
    private String rawText;
}
