package com.worklify.application.auth.dto;

import com.worklify.domain.auth.model.Role;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class RegisterRequest {

    @NotBlank(message = "Địa chỉ Email không được để trống")
    @Email(message = "Định dạng Email không hợp lệ")
    private String email;

    @NotBlank(message = "Mật khẩu không được để trống")
    @Size(min = 8, max = 72, message = "Mật khẩu phải có từ 8 đến 72 ký tự")
    private String password;

    @NotNull(message = "Vai trò người dùng bắt buộc phải chọn")
    private Role role;

    // Bắt buộc nếu role = CANDIDATE
    @Size(max = 255, message = "Họ và tên tối đa 255 ký tự")
    private String fullName;

    // Bắt buộc nếu role = EMPLOYER
    @Size(max = 255, message = "Tên công ty tối đa 255 ký tự")
    private String companyName;
}