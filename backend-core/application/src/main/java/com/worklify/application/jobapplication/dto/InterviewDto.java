package com.worklify.application.jobapplication.dto;

import com.worklify.domain.interview.model.Interview;
import com.worklify.domain.interview.model.InterviewMode;
import com.worklify.domain.interview.model.InterviewStatus;

import java.time.LocalDateTime;

public record InterviewDto(LocalDateTime scheduledAt, int durationMinutes, InterviewMode mode, String location,
                           String note, InterviewStatus status, String candidateMessage, LocalDateTime respondedAt,
                           int revision) {

    public static InterviewDto from(Interview i) {
        return i == null ? null : new InterviewDto(i.getScheduledAt(), i.getDurationMinutes(), i.getMode(),
                i.getLocation(), i.getNote(), i.getStatus(), i.getCandidateMessage(), i.getRespondedAt(), i.getRevision());
    }
}
