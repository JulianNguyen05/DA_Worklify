package com.worklify.application.admin.dto;

import lombok.Builder;
import lombok.Data;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/**
 * Báo cáo thống kê cho admin trong một khoảng ngày. Mỗi dòng là một map cột → giá trị (khoá cột cố định theo
 * từng loại báo cáo, frontend tự đặt nhãn); {@code byStatus} đếm số dòng theo cột "status".
 */
@Data
@Builder
public class AdminReportResponse {
    private String type;
    private LocalDate from;
    private LocalDate to;
    private int total;
    private Map<String, Long> byStatus;
    private List<Map<String, Object>> rows;
}
