package com.worklify.api.controller.calendar;

import com.worklify.api.common.response.ApiResponse;
import com.worklify.application.calendar.dto.CalendarEventDto;
import com.worklify.application.calendar.service.CalendarService;
import com.worklify.application.common.security.AccessControlService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.security.Principal;
import java.time.LocalDate;
import java.util.List;

/** Trang Lịch. Người dùng lấy từ JWT nên chỉ xem được lịch của chính mình. */
@RestController
@RequestMapping("/api/v1/calendar")
@RequiredArgsConstructor
@Tag(name = "14. Lịch", description = "Lịch phỏng vấn và hạn nộp hồ sơ của người đang đăng nhập")
@PreAuthorize("hasAnyRole('CANDIDATE', 'EMPLOYER')")
public class CalendarController {

    private final CalendarService calendarService;
    private final AccessControlService accessControlService;

    @GetMapping
    @Operation(summary = "Các mục trên lịch từ ngày from tới hết ngày to (yyyy-MM-dd, tối đa 62 ngày)")
    public ApiResponse<List<CalendarEventDto>> getEvents(
            @RequestParam("from") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam("to") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            Principal principal) {
        Long userId = accessControlService.requireUserId(principal.getName());
        return ApiResponse.success(calendarService.getEvents(userId, from, to));
    }
}
