package com.worklify.application.candidate.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

import java.time.LocalDate;

@Data
public class AwardRequest {
    @NotBlank(message = "Tên giải thưởng không được để trống")
    @jakarta.validation.constraints.Size(max = 255, message = "Tên giải thưởng tối đa 255 ký tự")
    private String title;
    @jakarta.validation.constraints.Size(max = 255, message = "Nơi trao tối đa 255 ký tự")
    private String issuer;
    private LocalDate awardedDate;
    @jakarta.validation.constraints.Size(max = 10000, message = "Mô tả tối đa 10000 ký tự")
    private String description;
    private int displayOrder;
}
