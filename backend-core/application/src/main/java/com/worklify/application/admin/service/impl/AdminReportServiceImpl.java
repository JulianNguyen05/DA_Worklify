package com.worklify.application.admin.service.impl;

import com.worklify.application.admin.dto.AdminReportResponse;
import com.worklify.application.admin.port.AdminReportPort;
import com.worklify.application.admin.service.AdminReportService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class AdminReportServiceImpl implements AdminReportService {

    private final AdminReportPort reportPort;

    @Override
    public AdminReportResponse getReport(String type, LocalDate from, LocalDate to) {
        if (type == null || type.isBlank()) {
            throw new IllegalArgumentException("Vui lòng chọn loại báo cáo.");
        }
        if (from == null || to == null) {
            throw new IllegalArgumentException("Vui lòng chọn đầy đủ khoảng thời gian.");
        }
        if (from.isAfter(to)) {
            throw new IllegalArgumentException("Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.");
        }
        if (ChronoUnit.DAYS.between(from, to) + 1 > MAX_DAYS) {
            throw new IllegalArgumentException("Mỗi báo cáo tối đa " + MAX_DAYS + " ngày.");
        }

        String normalized = type.trim().toUpperCase(Locale.ROOT);
        LocalDateTime start = from.atStartOfDay();
        LocalDateTime end = to.plusDays(1).atStartOfDay();
        List<Map<String, Object>> rows = switch (normalized) {
            case "USERS" -> reportPort.findUsersCreatedBetween(start, end);
            case "JOBS" -> reportPort.findJobsCreatedBetween(start, end);
            case "APPLICATIONS" -> reportPort.findApplicationsBetween(start, end);
            default -> throw new IllegalArgumentException("Loại báo cáo không hợp lệ (USERS, JOBS hoặc APPLICATIONS).");
        };

        Map<String, Long> byStatus = new LinkedHashMap<>();
        for (Map<String, Object> row : rows) {
            byStatus.merge(String.valueOf(row.get("status")), 1L, Long::sum);
        }

        return AdminReportResponse.builder()
                .type(normalized)
                .from(from)
                .to(to)
                .total(rows.size())
                .byStatus(byStatus)
                .rows(rows)
                .build();
    }
}
