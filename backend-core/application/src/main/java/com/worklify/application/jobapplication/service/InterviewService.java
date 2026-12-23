package com.worklify.application.jobapplication.service;

import com.worklify.application.jobapplication.dto.ApplicationResponse;
import com.worklify.application.jobapplication.dto.InterviewRequest;
import com.worklify.application.jobapplication.dto.InterviewResponseRequest;

import java.util.List;

public interface InterviewService {
    /** Đặt lịch lần đầu (đơn "Đã xem" chuyển sang "Mời phỏng vấn") hoặc sửa lịch đã gửi. */
    ApplicationResponse schedule(Long companyId, Long applicationId, InterviewRequest request);

    ApplicationResponse respond(Long candidateId, Long applicationId, InterviewResponseRequest request);

    /** Id các đơn có lịch phỏng vấn tới giờ nhắc. */
    List<Long> findDueReminders();

    /** Nhắc ứng viên và nhà tuyển dụng về lịch của đơn; đã nhắc hoặc lịch vừa đổi thì bỏ qua. */
    void sendReminder(Long applicationId);
}
