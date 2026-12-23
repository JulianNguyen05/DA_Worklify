package com.worklify.infrastructure.persistence.entity;

import com.worklify.domain.interview.model.InterviewMode;
import com.worklify.domain.interview.model.InterviewStatus;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "interviews",
        uniqueConstraints = @UniqueConstraint(name = "uk_interview_application", columnNames = "application_id"),
        indexes = @Index(name = "idx_interview_remind", columnList = "remind_at"))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InterviewJpaEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "application_id", nullable = false, updatable = false)
    private Long applicationId;

    @Column(name = "scheduled_at", nullable = false)
    private LocalDateTime scheduledAt;

    @Column(name = "duration_minutes", nullable = false)
    private int durationMinutes;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private InterviewMode mode;

    @Column(length = 500)
    private String location;

    @Column(length = 1000)
    private String note;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private InterviewStatus status;

    @Column(name = "candidate_message", length = 1000)
    private String candidateMessage;

    @Column(name = "responded_at")
    private LocalDateTime respondedAt;

    @Column(name = "remind_at")
    private LocalDateTime remindAt;

    @Column(nullable = false)
    private int revision;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
