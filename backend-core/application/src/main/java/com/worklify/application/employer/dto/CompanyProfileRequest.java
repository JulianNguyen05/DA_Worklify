package com.worklify.application.employer.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class CompanyProfileRequest {
    @NotBlank(message = "Tên công ty không được để trống")
    @Size(max = 255, message = "Tên công ty tối đa 255 ký tự")
    private String companyName;
    @Size(max = 255, message = "Website tối đa 255 ký tự")
    // Chỉ http(s) hoặc tên miền không kèm giao thức: chặn "javascript:..." (website hiện thành link ở trang admin/công khai)
    @Pattern(regexp = "^(|(?i:https?)://\\S+|[^\\s:/]+(\\.[^\\s:/]+)+([/?#]\\S*)?)$",
            message = "Website phải là địa chỉ http:// hoặc https://")
    private String website;
    @Size(max = 20000, message = "Giới thiệu công ty tối đa 20000 ký tự")
    private String description;
    // Thông tin chung, không bắt buộc (kiểm tra giá trị ở CompanyDetails)
    private String industry;
    private String companySize;
    private Integer foundedYear;
    private String address;
}