package com.worklify.application.calendar.service.impl;

import com.worklify.application.calendar.dto.CalendarEventDto;
import com.worklify.application.calendar.port.CalendarQueryPort;
import com.worklify.application.common.exception.ForbiddenOperationException;
import com.worklify.domain.auth.model.Role;
import com.worklify.domain.auth.model.User;
import com.worklify.domain.auth.repository.UserRepository;
import com.worklify.domain.interview.model.InterviewMode;
import com.worklify.domain.interview.model.InterviewStatus;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class CalendarServiceImplTest {

    private final UserRepository users = mock(UserRepository.class);
    private final CalendarQueryPort query = mock(CalendarQueryPort.class);
    private final CalendarServiceImpl service = new CalendarServiceImpl(users, query);
    private final LocalDate today = LocalDate.now();

    private void userIs(Role role) {
        when(users.findById(7L)).thenReturn(Optional.of(User.builder().id(7L).role(role).build()));
    }

    @Test
    void candidateGetsOwnInterviewsAndSavedJobDeadlinesSortedByTime() {
        userIs(Role.CANDIDATE);
        LocalDate from = today.plusDays(1), to = today.plusDays(10);
        var interview = new CalendarEventDto(from.atTime(14, 0), 1L, "Java", "FinNova", 5L, 60,
                InterviewMode.ONLINE, InterviewStatus.PROPOSED);
        var deadline = new CalendarEventDto(from.atTime(9, 0), 2L, "React", "FinNova");
        when(query.findCandidateInterviews(7L, from.atStartOfDay(), to.plusDays(1).atStartOfDay()))
                .thenReturn(List.of(interview));
        when(query.findSavedJobDeadlines(7L, from.atStartOfDay(), to.plusDays(1).atStartOfDay()))
                .thenReturn(List.of(deadline));

        assertThat(service.getEvents(7L, from, to)).containsExactly(deadline, interview);
        verify(query, never()).findEmployerInterviews(any(), any(), any());
        verify(query, never()).findEmployerJobDeadlines(any(), any(), any());
    }

    @Test
    void employerKeepsPastInterviewsButOnlyFutureDeadlines() {
        userIs(Role.EMPLOYER);
        LocalDateTime before = LocalDateTime.now();
        service.getEvents(7L, today.minusDays(10), today.plusDays(10));

        verify(query).findEmployerInterviews(eq(7L), eq(today.minusDays(10).atStartOfDay()), any());
        ArgumentCaptor<LocalDateTime> from = ArgumentCaptor.forClass(LocalDateTime.class);
        verify(query).findEmployerJobDeadlines(eq(7L), from.capture(), any());
        assertThat(from.getValue()).isBetween(before, LocalDateTime.now());
        verify(query, never()).findCandidateInterviews(any(), any(), any());
        verify(query, never()).findSavedJobDeadlines(any(), any(), any());
    }

    @Test
    void rejectsReversedOrTooLongRangeAndAdmin() {
        userIs(Role.ADMIN);
        assertThatThrownBy(() -> service.getEvents(7L, today, today.minusDays(1)))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.getEvents(7L, today, today.plusDays(CalendarServiceImpl.MAX_DAYS)))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.getEvents(7L, today, today.plusDays(CalendarServiceImpl.MAX_DAYS - 1)))
                .isInstanceOf(ForbiddenOperationException.class);
        verifyNoInteractions(query);
    }
}
