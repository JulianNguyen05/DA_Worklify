package com.worklify.application.admin.dto;

import lombok.Data;

@Data
public class CompanyModerationRequest {
    private String action; // "APPROVED" hoặc "REJECTED" (xem ModerationAction)
    private String reason; // Có thể null nếu approve
    /** Giá trị contentVersion của bản admin đang xem; nội dung đã đổi thì trả 409. Bỏ trống thì không kiểm tra. */
    private String contentVersion;
}
