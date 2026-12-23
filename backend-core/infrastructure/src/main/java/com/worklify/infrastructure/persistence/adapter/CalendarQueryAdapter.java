package com.worklify.infrastructure.persistence.adapter;

import com.worklify.application.calendar.dto.CalendarEventDto;
import com.worklify.application.calendar.port.CalendarQueryPort;
import com.worklify.infrastructure.persistence.repository.CalendarJpaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.List;

@Component
@RequiredArgsConstructor
public class CalendarQueryAdapter implements CalendarQueryPort {
    private final CalendarJpaRepository jpaRepository;

    @Override
    public List<CalendarEventDto> findCandidateInterviews(Long candidateId, LocalDateTime from, LocalDateTime to) {
        return jpaRepository.findCandidateInterviews(candidateId, from, to);
    }

    @Override
    public List<CalendarEventDto> findEmployerInterviews(Long employerId, LocalDateTime from, LocalDateTime to) {
        return jpaRepository.findEmployerInterviews(employerId, from, to);
    }

    @Override
    public List<CalendarEventDto> findSavedJobDeadlines(Long candidateId, LocalDateTime from, LocalDateTime to) {
        return jpaRepository.findSavedJobDeadlines(candidateId, from, to);
    }

    @Override
    public List<CalendarEventDto> findEmployerJobDeadlines(Long employerId, LocalDateTime from, LocalDateTime to) {
        return jpaRepository.findEmployerJobDeadlines(employerId, from, to);
    }
}
