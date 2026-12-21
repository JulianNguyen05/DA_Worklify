package com.worklify.application.candidate.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;

@Data
@JsonInclude(JsonInclude.Include.NON_NULL)
@JsonIgnoreProperties(ignoreUnknown = true)
public class ParsedActivityItem {
    private ExtractedField organization;
    private ExtractedField role;

    @JsonProperty("start_date")
    private ExtractedField startDate;

    @JsonProperty("end_date")
    private ExtractedField endDate;

    private String description;
}
