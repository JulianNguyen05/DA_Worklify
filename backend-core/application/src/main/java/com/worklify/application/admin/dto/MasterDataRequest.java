package com.worklify.application.admin.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

/** Admin thêm/đổi tên giá trị danh mục (Kỹ năng, Ngôn ngữ). */
@Data
public class MasterDataRequest {
    // SKILL hoặc LANGUAGE; chỉ cần khi thêm mới
    private String type;

    @NotBlank(message = "Tên danh mục không được để trống")
    @Size(max = 255, message = "Tên danh mục tối đa 255 ký tự")
    private String name;
}
