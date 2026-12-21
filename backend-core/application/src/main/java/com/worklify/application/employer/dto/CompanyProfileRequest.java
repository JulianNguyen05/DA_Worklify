package com.worklify.application.employer.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class CompanyProfileRequest {
    @NotBlank(message = "Tên công ty không được để trống")
    @Size(max = 255, message = "Tên công ty tối đa 255 ký tự")
    private String companyName;
    @Size(max = 255, message = "Website tối đa 255 ký tự")
    private String website;
    private String description;
    // Thông tin chung, không bắt buộc (kiểm tra giá trị ở CompanyDetails)
    private String industry;
    private String companySize;
    private Integer foundedYear;
    private String address;
}