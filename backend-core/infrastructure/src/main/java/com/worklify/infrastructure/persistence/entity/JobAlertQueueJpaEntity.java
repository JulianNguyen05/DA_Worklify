package com.worklify.infrastructure.persistence.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/** Tin vừa mở đang chờ chấm điểm để báo ứng viên; xong thì xoá dòng. */
@Entity
@Table(name = "job_alert_queue", indexes = @Index(name = "idx_job_alert_queue_next", columnList = "next_attempt_at"))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class JobAlertQueueJpaEntity {

    @Id
    @Column(name = "job_id")
    private Long jobId;

    /** Tăng mỗi lần tin được mở lại. Không dùng @Version vì bảng chỉ sửa bằng câu UPDATE có điều kiện. */
    @Column(nullable = false)
    private int version;

    @Column(nullable = false)
    private int attempts;

    @Column(name = "requested_at", nullable = false)
    private LocalDateTime requestedAt;

    @Column(name = "next_attempt_at", nullable = false)
    private LocalDateTime nextAttemptAt;
}
