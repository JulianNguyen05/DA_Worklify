package com.worklify.application.candidate.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

import java.time.LocalDate;

@Data
public class ProjectRequest {
    @NotBlank(message = "Tên dự án không được để trống")
    @jakarta.validation.constraints.Size(max = 255, message = "Tên dự án tối đa 255 ký tự")
    private String projectName;
    @jakarta.validation.constraints.Size(max = 255, message = "Vai trò tối đa 255 ký tự")
    private String role;
    @jakarta.validation.constraints.Size(max = 500, message = "Công nghệ tối đa 500 ký tự")
    private String techStack;
    @jakarta.validation.constraints.Size(max = 500, message = "Link dự án tối đa 500 ký tự")
    private String projectUrl;
    private LocalDate startDate;
    private LocalDate endDate;
    // Lombok sinh isCurrent() nên Jackson mặc định đặt tên "current"; frontend dùng key "isCurrent"
    @JsonProperty("isCurrent")
    private boolean isCurrent;
    @jakarta.validation.constraints.Size(max = 10000, message = "Mô tả tối đa 10000 ký tự")
    private String description;
    private int displayOrder;

    @jakarta.validation.constraints.AssertTrue(message = "Ngày kết thúc không được trước ngày bắt đầu")
    public boolean isDateRangeValid() {
        return isCurrent || startDate == null || endDate == null || !endDate.isBefore(startDate);
    }
}
