package com.worklify.application.admin.dto;

import lombok.Builder;
import lombok.Data;

import java.time.LocalDate;
import java.util.List;

/** Số liệu dashboard admin, tính trực tiếp từ DB (không còn dữ liệu giả). */
@Data
@Builder
public class DashboardStatsResponse {
    private long totalUsers;
    private long totalCandidates;
    private long totalCompanies;
    private long pendingCompanies;
    private long activeJobs;
    private long pendingJobs;
    private long totalApplications;
    private long successfulApplications;

    /** Số tin đăng / đơn ứng tuyển trong 7 ngày gần nhất (tính cả hôm nay). */
    private long newJobsLast7Days;
    private long newApplicationsLast7Days;

    /** Mỗi ngày trong 7 ngày gần nhất, cũ nhất trước. */
    private List<DailyActivity> activity;

    /** Số tin theo trạng thái; name là mã JobStatus (PENDING, ACTIVE, CLOSED, REJECTED), frontend tự đặt nhãn. */
    private List<ChartData> jobDistribution;

    @Data
    @Builder
    public static class ChartData {
        private String name;
        private long value;
    }

    @Data
    @Builder
    public static class DailyActivity {
        private LocalDate date;
        private long jobs;
        private long applications;
    }
}
