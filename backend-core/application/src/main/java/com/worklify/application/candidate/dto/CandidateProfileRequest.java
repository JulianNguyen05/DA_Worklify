// CandidateProfileRequest.java
package com.worklify.application.candidate.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;
import java.time.LocalDate;

@Data
public class CandidateProfileRequest {
    @NotBlank(message = "Họ tên không được để trống")
    @jakarta.validation.constraints.Size(max = 255, message = "Họ tên tối đa 255 ký tự")
    private String fullName;
    @jakarta.validation.constraints.Size(max = 255, message = "Chức danh tối đa 255 ký tự")
    private String headline;       // MỚI
    @jakarta.validation.constraints.Size(max = 20, message = "Số điện thoại tối đa 20 ký tự")
    private String phone;
    @jakarta.validation.constraints.Size(max = 191, message = "Email liên hệ tối đa 191 ký tự")
    private String emailContact;   // MỚI
    @jakarta.validation.constraints.Size(max = 20, message = "Giới tính tối đa 20 ký tự")
    private String gender;
    @jakarta.validation.constraints.Past(message = "Ngày sinh phải trước hôm nay")
    private LocalDate dob;
    @jakarta.validation.constraints.Size(max = 500, message = "Địa chỉ tối đa 500 ký tự")
    private String address;
    @jakarta.validation.constraints.Size(max = 255, message = "Website tối đa 255 ký tự")
    private String websiteUrl;     // MỚI
    @jakarta.validation.constraints.Size(max = 255, message = "Link LinkedIn tối đa 255 ký tự")
    private String linkedinUrl;    // MỚI
    @jakarta.validation.constraints.Size(max = 255, message = "Link GitHub tối đa 255 ký tự")
    private String githubUrl;      // MỚI
    @jakarta.validation.constraints.Size(max = 10000, message = "Giới thiệu tối đa 10000 ký tự")
    private String summary;
    private String skills;
}