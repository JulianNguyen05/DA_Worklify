package com.worklify.application.jobalert.dto;

import com.worklify.domain.jobalert.model.JobAlertSettings;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record JobAlertSettingsDto(
        @NotNull(message = "Vui lòng chọn bật hoặc tắt báo việc hợp") Boolean enabled,
        @NotNull(message = "Vui lòng chọn có nhận email hay không") Boolean emailEnabled,
        @NotNull(message = "Vui lòng chọn mức điểm")
        @Min(value = JobAlertSettings.LOWEST_MIN_SCORE, message = "Mức điểm báo việc phải từ 50 đến 90")
        @Max(value = JobAlertSettings.HIGHEST_MIN_SCORE, message = "Mức điểm báo việc phải từ 50 đến 90")
        Integer minScore) {

    public static JobAlertSettingsDto from(JobAlertSettings s) {
        return new JobAlertSettingsDto(s.enabled(), s.emailEnabled(), s.minScore());
    }
}
