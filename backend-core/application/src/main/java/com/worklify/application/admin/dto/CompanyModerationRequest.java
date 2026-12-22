package com.worklify.application.admin.dto;

import lombok.Data;

@Data
public class CompanyModerationRequest {
    private String action; // "APPROVED" hoặc "REJECTED" (xem ModerationAction)
    private String reason; // Có thể null nếu approve
}
