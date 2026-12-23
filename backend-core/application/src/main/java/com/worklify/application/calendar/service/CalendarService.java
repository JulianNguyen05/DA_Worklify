package com.worklify.application.calendar.service;

import com.worklify.application.calendar.dto.CalendarEventDto;

import java.time.LocalDate;
import java.util.List;

public interface CalendarService {
    /** Các mục trên lịch của người dùng từ ngày from tới hết ngày to, sớm nhất trước. */
    List<CalendarEventDto> getEvents(Long userId, LocalDate from, LocalDate to);
}
