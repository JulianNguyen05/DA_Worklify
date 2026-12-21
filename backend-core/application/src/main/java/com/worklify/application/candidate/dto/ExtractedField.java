package com.worklify.application.candidate.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.Data;

@Data
@JsonInclude(JsonInclude.Include.NON_NULL)
public class ExtractedField {
    private String value;
    private double confidence;
    private String source; // "RULE_BASED" | "LLM"
}