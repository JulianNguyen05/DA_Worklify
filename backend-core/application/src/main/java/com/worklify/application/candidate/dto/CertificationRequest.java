package com.worklify.application.candidate.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

import java.time.LocalDate;

@Data
public class CertificationRequest {
    @NotBlank(message = "Tên chứng chỉ không được để trống")
    @jakarta.validation.constraints.Size(max = 255, message = "Tên chứng chỉ tối đa 255 ký tự")
    private String name;
    @jakarta.validation.constraints.Size(max = 255, message = "Nơi cấp tối đa 255 ký tự")
    private String issuingOrg;
    private LocalDate issueDate;
    private LocalDate expiryDate;
    @jakarta.validation.constraints.Size(max = 255, message = "Mã chứng chỉ tối đa 255 ký tự")
    private String credentialId;
    @jakarta.validation.constraints.Size(max = 500, message = "Link chứng chỉ tối đa 500 ký tự")
    private String credentialUrl;
    private int displayOrder;

    @jakarta.validation.constraints.AssertTrue(message = "Ngày hết hạn không được trước ngày cấp")
    public boolean isDateRangeValid() {
        return issueDate == null || expiryDate == null || !expiryDate.isBefore(issueDate);
    }
}
