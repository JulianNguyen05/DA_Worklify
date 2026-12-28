package com.worklify.application.jobalert.service;

import com.worklify.application.jobalert.dto.JobAlertResponse;
import com.worklify.application.jobalert.dto.JobAlertSettingsDto;

import java.util.List;

/** Báo việc hợp: tin vừa mở được chấm với hồ sơ ứng viên, ai đủ điểm thì nhận chuông ngay và email gộp mỗi ngày. */
public interface JobAlertService {

    /** Tin vừa hiện công khai (admin duyệt, NTD mở lại). Gọi trong transaction của nghiệp vụ, chỉ ghi vào hàng chờ. */
    void jobOpened(Long jobId);

    List<JobAlertResponse> getMyAlerts(Long userId, int size);

    JobAlertSettingsDto getSettings(Long userId);

    JobAlertSettingsDto updateSettings(Long userId, JobAlertSettingsDto settings);
}
