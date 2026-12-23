package com.worklify.application.admin.service.impl;

import com.worklify.application.admin.dto.AdminReportOverview;
import com.worklify.application.admin.dto.AdminReportOverview.Bucket;
import com.worklify.application.admin.dto.AdminReportOverview.Interval;
import com.worklify.application.admin.dto.AdminReportOverview.Totals;
import com.worklify.application.admin.dto.AdminReportResponse;
import com.worklify.application.admin.port.AdminReportPort;
import com.worklify.application.admin.port.AdminReportPort.HourlyValue;
import com.worklify.application.admin.port.AdminReportPort.Metric;
import com.worklify.application.admin.service.AdminReportService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class AdminReportServiceImpl implements AdminReportService {

    /** Biểu đồ gộp theo ngày tới 31 ngày, theo tuần tới khoảng 6 tháng, dài hơn thì theo tháng. */
    private static final int MAX_DAILY = 31;
    private static final int MAX_WEEKLY = 184;
    private static final int TOP_SIZE = 5;

    private final AdminReportPort reportPort;

    @Override
    public AdminReportResponse getReport(String type, LocalDate from, LocalDate to) {
        if (type == null || type.isBlank()) {
            throw new IllegalArgumentException("Vui lòng chọn loại báo cáo.");
        }
        requireValidRange(from, to);

        String normalized = type.trim().toUpperCase(Locale.ROOT);
        LocalDateTime start = from.atStartOfDay();
        LocalDateTime end = to.plusDays(1).atStartOfDay();
        List<Map<String, Object>> rows = switch (normalized) {
            case "USERS" -> reportPort.findUsersCreatedBetween(start, end);
            case "JOBS" -> reportPort.findJobsCreatedBetween(start, end);
            case "APPLICATIONS" -> reportPort.findApplicationsBetween(start, end);
            case "REVENUE" -> reportPort.findPaymentsBetween(start, end);
            default -> throw new IllegalArgumentException("Loại báo cáo không hợp lệ.");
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

    @Override
    @Transactional(readOnly = true)
    public AdminReportOverview getOverview(LocalDate from, LocalDate to) {
        requireValidRange(from, to);
        long days = ChronoUnit.DAYS.between(from, to) + 1;
        LocalDate previousTo = from.minusDays(1);
        LocalDate previousFrom = from.minusDays(days);
        LocalDateTime start = from.atStartOfDay();
        LocalDateTime end = to.plusDays(1).atStartOfDay();

        Map<Metric, Map<LocalDate, Long>> current = new EnumMap<>(Metric.class);
        Map<Metric, Map<LocalDate, Long>> previous = new EnumMap<>(Metric.class);
        for (Metric metric : Metric.values()) {
            current.put(metric, byDay(reportPort.hourly(metric, start, end)));
            previous.put(metric, byDay(reportPort.hourly(metric, previousFrom.atStartOfDay(), start)));
        }

        Interval interval = days <= MAX_DAILY ? Interval.DAY : days <= MAX_WEEKLY ? Interval.WEEK : Interval.MONTH;
        List<Bucket> buckets = new ArrayList<>();
        for (LocalDate first = from; !first.isAfter(to); ) {
            LocalDate last = lastDayOfBucket(first, interval);
            if (last.isAfter(to)) last = to;
            Totals sum = totals(current, first, last);
            buckets.add(new Bucket(first, last, sum.users(), sum.jobs(), sum.applications(), sum.revenue()));
            first = last.plusDays(1);
        }

        return new AdminReportOverview(from, to, previousFrom, previousTo,
                totals(current, from, to), totals(previous, previousFrom, previousTo), interval, buckets,
                reportPort.applicationProgress(start, end), reportPort.revenueByPlan(start, end),
                reportPort.topCompanies(start, end, TOP_SIZE), reportPort.topIndustries(start, end, TOP_SIZE));
    }

    private static void requireValidRange(LocalDate from, LocalDate to) {
        if (from == null || to == null) {
            throw new IllegalArgumentException("Vui lòng chọn đầy đủ khoảng thời gian.");
        }
        if (from.isAfter(to)) {
            throw new IllegalArgumentException("Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.");
        }
        if (ChronoUnit.DAYS.between(from, to) + 1 > MAX_DAYS) {
            throw new IllegalArgumentException("Mỗi báo cáo tối đa " + MAX_DAYS + " ngày.");
        }
    }

    /** Tuần kết thúc Chủ nhật, tháng kết thúc ngày cuối tháng; cột đầu và cuối có thể ngắn hơn. */
    private static LocalDate lastDayOfBucket(LocalDate first, Interval interval) {
        return switch (interval) {
            case DAY -> first;
            case WEEK -> first.with(TemporalAdjusters.nextOrSame(DayOfWeek.SUNDAY));
            case MONTH -> first.with(TemporalAdjusters.lastDayOfMonth());
        };
    }

    private static Map<LocalDate, Long> byDay(List<HourlyValue> values) {
        Map<LocalDate, Long> days = new HashMap<>();
        for (HourlyValue v : values) days.merge(v.at().toLocalDate(), v.value(), Long::sum);
        return days;
    }

    private static Totals totals(Map<Metric, Map<LocalDate, Long>> data, LocalDate from, LocalDate to) {
        return new Totals(sum(data.get(Metric.USERS), from, to), sum(data.get(Metric.JOBS), from, to),
                sum(data.get(Metric.APPLICATIONS), from, to), sum(data.get(Metric.REVENUE), from, to));
    }

    private static long sum(Map<LocalDate, Long> days, LocalDate from, LocalDate to) {
        long sum = 0;
        for (LocalDate d = from; !d.isAfter(to); d = d.plusDays(1)) sum += days.getOrDefault(d, 0L);
        return sum;
    }
}
