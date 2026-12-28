package com.worklify.domain.jobalert.model;

import java.time.LocalDateTime;

/**
 * Tin vừa mở, đang chờ chấm điểm với hồ sơ ứng viên.
 *
 * @param version tăng mỗi lần tin được mở lại; tin mở lại trong lúc đang chấm thì lượt cũ không xoá mất lượt mới
 */
public record QueuedJob(Long jobId, int version, int attempts, LocalDateTime requestedAt) {
}
