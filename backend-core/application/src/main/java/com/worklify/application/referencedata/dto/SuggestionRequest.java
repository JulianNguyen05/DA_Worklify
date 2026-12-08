package com.worklify.application.referencedata.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class SuggestionRequest {
    @NotBlank(message = "type không được để trống")
    private String type;

    @NotBlank(message = "Tên đề xuất không được để trống")
    @Size(max = 255, message = "Tên đề xuất tối đa 255 ký tự")
    private String name;

    /**
     * Chỉ nhận CREATE (để trống cũng hiểu là CREATE). Sửa/xoá giá trị dùng chung do admin
     * làm trực tiếp ở trang Danh mục, ứng viên không đề xuất EDIT/DELETE nữa.
     */
    private String requestType;

    /** Trình độ kỹ năng / mức độ ngôn ngữ sẽ gắn vào hồ sơ khi đề xuất được duyệt (tuỳ chọn). */
    @Size(max = 50, message = "Trình độ tối đa 50 ký tự")
    private String level;
}
