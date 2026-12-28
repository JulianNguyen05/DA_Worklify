package com.worklify.application.matching.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * Điểm của hồ sơ với một tin, tách riêng phần kỹ năng (backend-ml /scoring/skill-map):
 * điểm = baseScore + pointsPerRequirement × số yêu cầu đã đạt. Thang 0-100.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SkillMapScore {
    private double score;
    private double baseScore;
    /** 0 nếu tin không nêu kỹ năng nào. */
    private double pointsPerRequirement;
    private List<Requirement> requirements;

    /** Một yêu cầu kỹ năng; nhiều kỹ năng nghĩa là chỉ cần có một ("MySQL hoặc PostgreSQL"). */
    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Requirement {
        private List<String> skills;
        private boolean met;
    }
}
