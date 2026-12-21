package com.worklify.application.candidate.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.Data;

@Data
@JsonInclude(JsonInclude.Include.NON_NULL)
public class ContactInfoDto {
    private ExtractedField email;
    private ExtractedField phone;

    @JsonProperty("linkedin_url")
    private ExtractedField linkedinUrl;

    @JsonProperty("github_url")
    private ExtractedField githubUrl;

    @JsonProperty("website_url")
    private ExtractedField websiteUrl;
}