package com.worklify.application.admin;

import com.worklify.application.admin.dto.AdminReportResponse;
import com.worklify.application.admin.port.AdminReportPort;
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
        verifyNoInteractions(port);
    }
}
