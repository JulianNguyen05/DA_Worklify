package com.worklify.application.calendar.service.impl;

import com.worklify.application.calendar.dto.CalendarEventDto;
import com.worklify.application.calendar.port.CalendarQueryPort;
import com.worklify.application.calendar.service.CalendarService;
import com.worklify.application.common.exception.ForbiddenOperationException;
import com.worklify.application.common.exception.ResourceNotFoundException;
import com.worklify.domain.auth.model.User;
import com.worklify.domain.auth.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

@Service
@RequiredArgsConstructor
public class CalendarServiceImpl implements CalendarService {

    /** Đủ cho lưới 6 tuần của một tháng, chặn việc tải cả năm trong một lần gọi. */
    static final int MAX_DAYS = 62;

    private final UserRepository userRepository;
    private final CalendarQueryPort calendarQuery;

    @Override
    @Transactional(readOnly = true)
    public List<CalendarEventDto> getEvents(Long userId, LocalDate from, LocalDate to) {
        if (to.isBefore(from)) {
            throw new IllegalArgumentException("Ngày kết thúc phải sau ngày bắt đầu.");
        }
        if (ChronoUnit.DAYS.between(from, to) >= MAX_DAYS) {
            throw new IllegalArgumentException("Chỉ xem được tối đa " + MAX_DAYS + " ngày mỗi lần.");
        }
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng"));

        LocalDateTime start = from.atStartOfDay();
        LocalDateTime end = to.plusDays(1).atStartOfDay();
        // Hạn nộp đã qua thì tin không còn nhận hồ sơ, không hiện nữa; lịch phỏng vấn đã qua vẫn hiện để xem lại
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime deadlineStart = start.isAfter(now) ? start : now;

        List<CalendarEventDto> events = new ArrayList<>();
        switch (user.getRole()) {
            case CANDIDATE -> {
                events.addAll(calendarQuery.findCandidateInterviews(userId, start, end));
                events.addAll(calendarQuery.findSavedJobDeadlines(userId, deadlineStart, end));
            }
            case EMPLOYER -> {
                events.addAll(calendarQuery.findEmployerInterviews(userId, start, end));
                events.addAll(calendarQuery.findEmployerJobDeadlines(userId, deadlineStart, end));
            }
            default -> throw new ForbiddenOperationException("Trang Lịch chỉ dành cho ứng viên và nhà tuyển dụng.");
        }
        events.sort(Comparator.comparing(CalendarEventDto::at).thenComparing(CalendarEventDto::type));
        return events;
    }
}
