package com.worklify.application.admin;

import com.worklify.application.admin.dto.AdminReportOverview;
import com.worklify.application.admin.dto.AdminReportOverview.Bucket;
import com.worklify.application.admin.dto.AdminReportOverview.Interval;
import com.worklify.application.admin.dto.AdminReportResponse;
import com.worklify.application.admin.port.AdminReportPort;
import com.worklify.application.admin.port.AdminReportPort.HourlyValue;
import com.worklify.application.admin.port.AdminReportPort.Metric;
import com.worklify.application.admin.service.impl.AdminReportServiceImpl;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class AdminReportServiceTest {

    private final AdminReportPort port = mock(AdminReportPort.class);
    private final AdminReportServiceImpl service = new AdminReportServiceImpl(port);

    @Test
    void reportCoversWholeLastDayAndCountsByStatus() {
        LocalDate from = LocalDate.of(2026, 12, 1);
        LocalDate to = LocalDate.of(2026, 12, 8);
        when(port.findApplicationsBetween(from.atStartOfDay(), to.plusDays(1).atStartOfDay())).thenReturn(List.of(
                Map.of("id", 1L, "status", "PENDING"),
                Map.of("id", 2L, "status", "ACCEPTED"),
                Map.of("id", 3L, "status", "PENDING")));

        AdminReportResponse report = service.getReport("applications", from, to);

        assertThat(report.getType()).isEqualTo("APPLICATIONS");
        assertThat(report.getTotal()).isEqualTo(3);
        assertThat(report.getByStatus()).containsEntry("PENDING", 2L).containsEntry("ACCEPTED", 1L);
        verify(port).findApplicationsBetween(from.atStartOfDay(), to.plusDays(1).atStartOfDay());
    }

    @Test
    void rejectsInvalidInput() {
        LocalDate day = LocalDate.of(2026, 12, 8);
        assertThatThrownBy(() -> service.getReport("USERS", day, day.minusDays(1)))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.getReport("USERS", day.minusDays(400), day))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.getReport("SALARY", day, day))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.getReport("USERS", null, day))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.getOverview(day, day.minusDays(1)))
                .isInstanceOf(IllegalArgumentException.class);
        verifyNoInteractions(port);
    }

    @Test
    void overviewComparesWithPreviousPeriodOfSameLength() {
        LocalDate from = LocalDate.of(2026, 12, 8);
        LocalDate to = LocalDate.of(2026, 12, 14);
        when(port.hourly(Metric.REVENUE, from.atStartOfDay(), to.plusDays(1).atStartOfDay())).thenReturn(List.of(
                new HourlyValue(from.atTime(0, 5), 100), new HourlyValue(from.atTime(23, 59), 20),
                new HourlyValue(to.atTime(23, 59), 3)));
        when(port.hourly(Metric.REVENUE, LocalDate.of(2026, 12, 1).atStartOfDay(), from.atStartOfDay()))
                .thenReturn(List.of(new HourlyValue(LocalDate.of(2026, 12, 7).atTime(12, 0), 50)));

        AdminReportOverview o = service.getOverview(from, to);

        assertThat(o.previousFrom()).isEqualTo(LocalDate.of(2026, 12, 1));
        assertThat(o.previousTo()).isEqualTo(LocalDate.of(2026, 12, 7));
        assertThat(o.totals().revenue()).isEqualTo(123);
        assertThat(o.previous().revenue()).isEqualTo(50);
        assertThat(o.interval()).isEqualTo(Interval.DAY);
        assertThat(o.buckets()).extracting(Bucket::revenue).containsExactly(120L, 0L, 0L, 0L, 0L, 0L, 3L);
    }

    @Test
    void longRangesAreGroupedByWeekThenMonthWithoutGaps() {
        LocalDate from = LocalDate.of(2026, 10, 1); // Thứ Năm
        AdminReportOverview weekly = service.getOverview(from, LocalDate.of(2026, 12, 23));
        assertThat(weekly.interval()).isEqualTo(Interval.WEEK);
        assertThat(weekly.buckets().get(0).to()).isEqualTo(LocalDate.of(2026, 10, 4));
        assertThat(weekly.buckets().get(1).from()).isEqualTo(LocalDate.of(2026, 10, 5));
        assertThat(weekly.buckets().get(weekly.buckets().size() - 1).to()).isEqualTo(LocalDate.of(2026, 12, 23));

        AdminReportOverview monthly = service.getOverview(LocalDate.of(2026, 1, 15), LocalDate.of(2026, 12, 23));
        assertThat(monthly.interval()).isEqualTo(Interval.MONTH);
        assertThat(monthly.buckets()).hasSize(12);
        assertThat(monthly.buckets().get(1).from()).isEqualTo(LocalDate.of(2026, 2, 1));
    }
}
