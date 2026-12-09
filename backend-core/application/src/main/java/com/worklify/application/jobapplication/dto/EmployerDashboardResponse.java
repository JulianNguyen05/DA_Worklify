package com.worklify.application.jobapplication.dto;

import com.worklify.domain.application.model.ApplicationStatus;
import lombok.Builder;
import lombok.Data;

import java.util.List;
import java.util.Map;

/** Số liệu trang tổng quan của nhà tuyển dụng, tính trên toàn bộ tin và đơn của công ty. */
@Data
@Builder
public class EmployerDashboardResponse {
    private Long companyId;
    private long totalJobs;
    /** Tin ACTIVE và chưa hết hạn. */
    private long openJobs;
    private long totalApplications;
    /** Có đủ mọi trạng thái (trạng thái chưa có đơn = 0). */
    private Map<ApplicationStatus, Long> applicationsByStatus;
    private List<ApplicationResponse> recentApplications;
}
