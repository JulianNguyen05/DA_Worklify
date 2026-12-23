package com.worklify.application.candidate.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class HobbyRequest {
    @NotBlank(message = "Tên sở thích không được để trống")
    @jakarta.validation.constraints.Size(max = 255, message = "Tên sở thích tối đa 255 ký tự")
    private String name;
    private int displayOrder;
}
