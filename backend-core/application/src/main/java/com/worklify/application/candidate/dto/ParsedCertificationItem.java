package com.worklify.application.candidate.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.Data;

@Data
@JsonInclude(JsonInclude.Include.NON_NULL)
@JsonIgnoreProperties(ignoreUnknown = true)
public class ParsedCertificationItem {
    private ExtractedField name;
    private ExtractedField issuer;
    private ExtractedField date;
}
