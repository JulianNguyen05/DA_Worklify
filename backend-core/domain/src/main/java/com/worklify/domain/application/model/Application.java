package com.worklify.domain.application.model;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class Application {
    public static final int MAX_STATUS_NOTE_LENGTH = 1000;
    /** Số lần tối đa một ứng viên được nộp vào cùng một tin (tính cả đơn đã rút / bị từ chối). */
    public static final int MAX_ATTEMPTS_PER_JOB = 3;

    private Long id;
    private Long candidateId;
    private Long jobId;
    private Long cvId;
    private String coverLetter;
    private ApplicationStatus status;
    private LocalDateTime appliedAt;
    /** Lời nhắn của nhà tuyển dụng gửi kèm lần đổi trạng thái gần nhất (lịch phỏng vấn, lý do từ chối...). */
    private String statusNote;
    private LocalDateTime statusUpdatedAt;
    /** Lần nộp thứ mấy vào tin này (1..MAX_ATTEMPTS_PER_JOB); DB có khoá unique (job, ứng viên, lần nộp). */
    private int attemptNo;
    private LocalDateTime withdrawnAt;

    /** Tạo đơn ứng tuyển mới; {@code attemptNo} = số đơn đã có của ứng viên cho tin này + 1. */
    public static Application createNew(Long jobId, Long cvId, Long candidateId, String coverLetter, int attemptNo) {
        if (attemptNo < 1 || attemptNo > MAX_ATTEMPTS_PER_JOB) {
            throw new IllegalStateException("Bạn đã nộp hồ sơ vào tin này " + MAX_ATTEMPTS_PER_JOB
                    + " lần nên không nộp thêm được nữa.");
        }
        return Application.builder()
                .attemptNo(attemptNo)
                .jobId(jobId)
                .cvId(cvId)
                .candidateId(candidateId)
                .coverLetter(coverLetter)
                .status(ApplicationStatus.PENDING)
                .appliedAt(LocalDateTime.now())
                .build();
    }

    /**
     * Chuyển trạng thái theo đúng quy trình tuyển dụng
     * PENDING → REVIEWED → INTERVIEW_SCHEDULED → ACCEPTED / REJECTED.
     * Có thể từ chối ở bất kỳ bước nào trước khi có kết quả; ACCEPTED/REJECTED là trạng thái cuối.
     * {@code note} là lời nhắn gửi ứng viên (không bắt buộc); lần đổi trạng thái sau sẽ thay lời nhắn cũ.
     */
    public void updateStatus(ApplicationStatus next, String note) {
        if (next == null) {
            throw new IllegalArgumentException("Trạng thái mới không được để trống.");
        }
        if (!this.status.canMoveTo(next)) {
            throw new IllegalStateException(String.format(
                    "Không thể chuyển hồ sơ từ trạng thái %s sang %s.", this.status, next));
        }
        String trimmed = note == null ? null : note.strip();
        if (trimmed != null && trimmed.length() > MAX_STATUS_NOTE_LENGTH) {
            throw new IllegalArgumentException("Lời nhắn tối đa " + MAX_STATUS_NOTE_LENGTH + " ký tự.");
        }
        this.status = next;
        this.statusNote = (trimmed == null || trimmed.isEmpty()) ? null : trimmed;
        this.statusUpdatedAt = LocalDateTime.now();
    }

    /** Ứng viên chỉ rút được đơn khi nhà tuyển dụng chưa xử lý. */
    public void ensureWithdrawable() {
        if (this.status != ApplicationStatus.PENDING) {
            throw new IllegalStateException("Chỉ có thể rút hồ sơ khi nhà tuyển dụng chưa xem xét (đang chờ).");
        }
    }

    /** Rút đơn: giữ lại làm lịch sử với trạng thái WITHDRAWN thay vì xoá. */
    public void withdraw(LocalDateTime now) {
        ensureWithdrawable();
        this.status = ApplicationStatus.WITHDRAWN;
        this.withdrawnAt = now;
        this.statusUpdatedAt = now;
    }
}
