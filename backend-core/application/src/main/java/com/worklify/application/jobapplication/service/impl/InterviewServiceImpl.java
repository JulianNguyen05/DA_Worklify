package com.worklify.application.jobapplication.service.impl;

import com.worklify.application.common.exception.ForbiddenOperationException;
import com.worklify.application.common.exception.ResourceNotFoundException;
import com.worklify.application.jobapplication.dto.ApplicationResponse;
import com.worklify.application.jobapplication.dto.InterviewRequest;
import com.worklify.application.jobapplication.dto.InterviewResponseRequest;
import com.worklify.application.jobapplication.service.InterviewService;
import com.worklify.application.jobapplication.service.JobApplicationService;
import com.worklify.domain.application.model.Application;
import com.worklify.domain.application.model.ApplicationStatus;
import com.worklify.domain.application.repository.ApplicationRepository;
import com.worklify.domain.interview.model.Interview;
import com.worklify.domain.interview.repository.InterviewRepository;
import com.worklify.domain.job.model.JobPosting;
import com.worklify.domain.job.repository.JobPostingRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional
public class InterviewServiceImpl implements InterviewService {

    private static final int REMINDER_BATCH = 100;

    private final ApplicationRepository applicationRepository;
    private final JobPostingRepository jobPostingRepository;
    private final InterviewRepository interviewRepository;
    private final JobApplicationService applicationService;
    private final InterviewNotifier notifier;

    @Override
    public ApplicationResponse schedule(Long companyId, Long applicationId, InterviewRequest request) {
        Application application = findApplication(applicationId);
        JobPosting job = jobPostingRepository.findById(application.getJobId())
                .orElseThrow(() -> new ResourceNotFoundException("Tin tuyển dụng liên kết không tồn tại"));
        if (!job.getCompanyId().equals(companyId)) {
            throw new ForbiddenOperationException("Bạn không có quyền đặt lịch phỏng vấn cho đơn này.");
        }

        LocalDateTime now = LocalDateTime.now();
        ApplicationStatus previous = application.getStatus();
        if (previous == ApplicationStatus.PENDING) {
            throw new IllegalStateException("Vui lòng đánh dấu đã xem hồ sơ trước khi mời phỏng vấn.");
        }
        if (previous != ApplicationStatus.REVIEWED && previous != ApplicationStatus.INTERVIEW_SCHEDULED) {
            throw new IllegalStateException("Hồ sơ này đã có kết quả nên không đặt lịch phỏng vấn được nữa.");
        }

        Interview existing = interviewRepository.findByApplicationId(applicationId).orElse(null);
        if (existing == null) {
            interviewRepository.create(Interview.schedule(applicationId, request.getScheduledAt(),
                    request.getDurationMinutes(), request.getMode(), request.getLocation(), request.getNote(), now));
        } else {
            int seen = existing.getRevision();
            existing.reschedule(request.getScheduledAt(), request.getDurationMinutes(), request.getMode(),
                    request.getLocation(), request.getNote(), now);
            if (!interviewRepository.updateSchedule(existing, seen)) {
                throw new IllegalStateException("Lịch phỏng vấn vừa được cập nhật ở nơi khác, vui lòng tải lại trang.");
            }
        }

        if (previous == ApplicationStatus.REVIEWED) {
            application.updateStatus(ApplicationStatus.INTERVIEW_SCHEDULED, null);
            if (!applicationRepository.updateStatusIfCurrent(application, previous)) {
                throw new IllegalStateException("Đơn ứng tuyển vừa được cập nhật ở nơi khác, vui lòng tải lại trang.");
            }
        }

        ApplicationResponse response = applicationService.getApplicationById(applicationId);
        notifier.scheduled(response, existing != null);
        return response;
    }

    @Override
    public ApplicationResponse respond(Long candidateId, Long applicationId, InterviewResponseRequest request) {
        Application application = findApplication(applicationId);
        if (!application.getCandidateId().equals(candidateId)) {
            throw new ForbiddenOperationException("Bạn không thể trả lời lịch phỏng vấn của người khác.");
        }
        Interview interview = interviewRepository.findByApplicationId(applicationId)
                .orElseThrow(() -> new ResourceNotFoundException("Đơn này chưa có lịch phỏng vấn."));
        if (application.getStatus() != ApplicationStatus.INTERVIEW_SCHEDULED) {
            throw new IllegalStateException("Đơn này đã có kết quả nên không cần trả lời lịch phỏng vấn nữa.");
        }
        int seen = request.getRevision();
        if (interview.getRevision() != seen) {
            throw scheduleChanged();
        }

        LocalDateTime now = LocalDateTime.now();
        if (request.getAction() == InterviewResponseRequest.Action.CONFIRM) {
            interview.confirm(request.getMessage(), now);
        } else {
            interview.requestChange(request.getMessage(), now);
        }
        if (!interviewRepository.updateResponse(interview, seen)) {
            throw scheduleChanged();
        }
        ApplicationResponse response = applicationService.getApplicationById(applicationId);
        notifier.responded(response);
        return response;
    }

    @Override
    @Transactional(readOnly = true)
    public List<Long> findDueReminders() {
        return interviewRepository.findApplicationIdsDueForReminder(LocalDateTime.now(), REMINDER_BATCH);
    }

    @Override
    public void sendReminder(Long applicationId) {
        Interview interview = interviewRepository.findByApplicationId(applicationId).orElse(null);
        if (interview == null || interview.getRemindAt() == null
                || !interviewRepository.claimReminder(interview.getId(), interview.getRemindAt())) {
            return;
        }
        notifier.reminder(applicationService.getApplicationById(applicationId));
    }

    private Application findApplication(Long id) {
        return applicationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn ứng tuyển"));
    }

    private static IllegalStateException scheduleChanged() {
        return new IllegalStateException("Lịch phỏng vấn vừa được thay đổi, vui lòng tải lại trang để xem lịch mới.");
    }
}
