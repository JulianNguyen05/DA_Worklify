package com.worklify.application.candidate.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.Data;

/** Một ngoại ngữ đọc được từ CV, vd name = "Tiếng Anh", level = "TOEIC 850". */
@Data
@JsonInclude(JsonInclude.Include.NON_NULL)
@JsonIgnoreProperties(ignoreUnknown = true)
public class ParsedLanguageItem {
    private ExtractedField name;
    private ExtractedField level;
}
