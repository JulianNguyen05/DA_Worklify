package com.worklify.application.admin.service;

import com.worklify.application.admin.dto.AdminReportOverview;
import com.worklify.application.admin.dto.AdminReportResponse;

import java.time.LocalDate;

public interface AdminReportService {

    /** Số ngày tối đa của một báo cáo, tránh truy vấn quá lớn. */
    int MAX_DAYS = 366;

    /**
     * Báo cáo theo loại (USERS: tài khoản đăng ký mới, JOBS: tin đăng mới, APPLICATIONS: đơn ứng tuyển,
     * REVENUE: giao dịch mua gói đã thanh toán)
     * trong khoảng [from, to], tính cả hai ngày.
     */
    AdminReportResponse getReport(String type, LocalDate from, LocalDate to);

    /** Số liệu tổng hợp trong [from, to], so với kỳ liền trước dài bằng nhau. */
    AdminReportOverview getOverview(LocalDate from, LocalDate to);
}
