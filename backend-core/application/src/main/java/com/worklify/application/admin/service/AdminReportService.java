package com.worklify.application.admin.service;

import com.worklify.application.admin.dto.AdminReportResponse;

import java.time.LocalDate;

public interface AdminReportService {

    /** Số ngày tối đa của một báo cáo, tránh truy vấn quá lớn. */
    int MAX_DAYS = 366;

    /**
     * Báo cáo theo loại (USERS: tài khoản đăng ký mới, JOBS: tin đăng mới, APPLICATIONS: đơn ứng tuyển)
     * trong khoảng [from, to], tính cả hai ngày.
     */
    AdminReportResponse getReport(String type, LocalDate from, LocalDate to);
}
