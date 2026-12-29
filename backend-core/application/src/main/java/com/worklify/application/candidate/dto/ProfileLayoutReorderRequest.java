package com.worklify.application.candidate.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.util.List;

@Data
public class ProfileLayoutReorderRequest {
    @NotEmpty(message = "Danh sách block không được để trống")
    private List<@NotNull(message = "Danh sách block có phần tử trống") @Valid LayoutPositionItem> items;
}