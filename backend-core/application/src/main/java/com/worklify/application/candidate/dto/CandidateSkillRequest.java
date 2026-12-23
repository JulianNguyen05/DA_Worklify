package com.worklify.application.candidate.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class CandidateSkillRequest {
    @NotBlank(message = "Tên kỹ năng không được để trống")
    private String skillName;
    @jakarta.validation.constraints.Size(max = 50, message = "Trình độ tối đa 50 ký tự")
    private String level;
    // Ánh xạ vào cột note của bảng candidate_skills
    @jakarta.validation.constraints.Size(max = 255, message = "Ghi chú tối đa 255 ký tự")
    private String description;
}