package com.worklify.application.candidate.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.Data;

@Data
@JsonInclude(JsonInclude.Include.NON_NULL)
public class ParsedSkillItem {
    private String name;

    @JsonProperty("matched_skill_id")
    private Long matchedSkillId;

    private double confidence;
}