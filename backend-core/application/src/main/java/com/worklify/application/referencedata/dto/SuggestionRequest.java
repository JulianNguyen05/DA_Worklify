package com.worklify.application.referencedata.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class SuggestionRequest {
    @NotBlank(message = "type không được để trống")
    private String type;

    @NotBlank(message = "Tên đề xuất không được để trống")
    private String name;

    /** Chỉ còn nhận CREATE (để trống cũng hiểu là CREATE); EDIT/DELETE trả 400. */
    private String requestType;

    /** Không dùng cho CREATE, giữ để client cũ gửi lên không bị lỗi parse. */
    private Long targetReferenceValueId;
}