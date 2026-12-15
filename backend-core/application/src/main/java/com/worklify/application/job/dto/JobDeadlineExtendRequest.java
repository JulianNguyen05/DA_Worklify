package com.worklify.application.job.dto;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.time.LocalDateTime;

@Data
public class JobDeadlineExtendRequest {

    @NotNull(message = "Vui lòng chọn hạn nộp mới.")
    private LocalDateTime expiresAt;
}
