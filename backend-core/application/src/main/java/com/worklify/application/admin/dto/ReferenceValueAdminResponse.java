package com.worklify.application.admin.dto;

import lombok.Builder;
import lombok.Data;

/** Một giá trị danh mục kèm số hồ sơ ứng viên đang dùng (chỉ xoá được khi usageCount = 0). */
@Data
@Builder
public class ReferenceValueAdminResponse {
    private Long id;
    private String type;
    private String name;
    private long usageCount;
}
