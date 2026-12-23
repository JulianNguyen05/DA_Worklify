// EducationRequest.java
package com.worklify.application.candidate.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;
import java.math.BigDecimal;
import java.time.LocalDate;

@Data
public class EducationRequest {
    @NotBlank(message = "Tên trường học không được để trống")
    @jakarta.validation.constraints.Size(max = 255, message = "Tên trường tối đa 255 ký tự")
    private String schoolName;
    @jakarta.validation.constraints.Size(max = 255, message = "Ngành học tối đa 255 ký tự")
    private String major;
    @jakarta.validation.constraints.Size(max = 100, message = "Bằng cấp tối đa 100 ký tự")
    private String degree;
    private LocalDate startDate;
    private LocalDate endDate;
    // Lombok sinh isCurrent() nên Jackson mặc định đặt tên "current"; frontend dùng key "isCurrent"
    @JsonProperty("isCurrent")
    private boolean isCurrent;
    @jakarta.validation.constraints.DecimalMin(value = "0", message = "GPA không được âm")
    @jakarta.validation.constraints.DecimalMax(value = "9.99", message = "GPA tối đa 9.99")
    private BigDecimal gpa;
    @jakarta.validation.constraints.Size(max = 10000, message = "Mô tả tối đa 10000 ký tự")
    private String description;
    private int displayOrder;

    @jakarta.validation.constraints.AssertTrue(message = "Ngày kết thúc không được trước ngày bắt đầu")
    public boolean isDateRangeValid() {
        return isCurrent || startDate == null || endDate == null || !endDate.isBefore(startDate);
    }
}