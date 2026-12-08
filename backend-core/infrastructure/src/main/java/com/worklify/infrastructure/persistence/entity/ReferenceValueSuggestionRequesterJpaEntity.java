package com.worklify.infrastructure.persistence.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/** Map bảng reference_value_suggestion_requesters: mỗi dòng là một ứng viên đã đề xuất cùng giá trị. */
@Entity
@Table(name = "reference_value_suggestion_requesters",
        uniqueConstraints = @UniqueConstraint(name = "uq_suggestion_requester", columnNames = {"suggestion_id", "user_id"}),
        indexes = @Index(name = "idx_suggestion_requester_user", columnList = "user_id"))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ReferenceValueSuggestionRequesterJpaEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "suggestion_id", nullable = false)
    private Long suggestionId;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    /** Trình độ kỹ năng / mức độ ngôn ngữ muốn gắn khi đề xuất được duyệt. */
    @Column(length = 50)
    private String level;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
