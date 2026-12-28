package com.worklify.application.matching.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * Payload gửi sang backend-ml POST /scoring/skill-map: một CV chấm với nhiều JD (tối đa 200).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonInclude(JsonInclude.Include.NON_NULL)
public class SkillMapScoreRequest {
    private CvJdScoreRequest.Cv cv;
    private List<CvJdScoreRequest.Jd> jds;
}
