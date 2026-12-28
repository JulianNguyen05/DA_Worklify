package com.worklify.domain.jobalert.repository;

import com.worklify.domain.jobalert.model.JobAlertSettings;
import com.worklify.domain.jobalert.model.JobMatchAlert;
import com.worklify.domain.jobalert.model.QueuedJob;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;

public interface JobAlertRepository {

    // ----- hàng chờ chấm điểm

    /** Đưa tin vào hàng chờ; đang chờ sẵn thì tính lại từ đầu. */
    void enqueue(Long jobId, LocalDateTime now);

    List<Long> findDueJobIds(LocalDateTime now, int limit);

    /**
     * Giữ tin để xử lý tới `leaseUntil` (tăng số lần thử); rỗng nếu lượt khác đã giữ. Backend tắt giữa chừng thì hết
     * hạn giữ tin sẽ được làm lại.
     */
    Optional<QueuedJob> claim(Long jobId, LocalDateTime now, LocalDateTime leaseUntil);

    void retryAt(QueuedJob job, LocalDateTime at);

    void finish(QueuedJob job);

    // ----- ứng viên cần chấm

    /**
     * Ứng viên có thể nhận tin này, id tăng dần từ sau `afterUserId`: tài khoản hoạt động, có hồ sơ, không tắt báo việc,
     * chưa được báo tin này và chưa ứng tuyển (đơn đã rút không tính).
     */
    List<Long> findCandidateIdsToScore(Long jobId, Long afterUserId, int limit);

    // ----- tin đã báo

    /** false nếu tin này đã báo cho ứng viên. */
    boolean saveIfAbsent(JobMatchAlert alert);

    /** userId → số tin đã báo từ `since`. */
    Map<Long, Long> countSince(Collection<Long> userIds, LocalDateTime since);

    /** Tin đã báo còn nhận hồ sơ mà ứng viên chưa nộp, mới nhất trước. */
    List<JobMatchAlert> findOpenAlerts(Long userId, LocalDateTime now, int limit);

    // ----- email gộp

    /**
     * Người có tin chưa gửi email, tin chờ lâu nhất đã báo trước `settledBefore`, bật nhận email và chưa có email nào
     * từ `startOfDay`.
     */
    List<Long> findUserIdsToEmail(LocalDateTime createdSince, LocalDateTime settledBefore, LocalDateTime startOfDay, int limit);

    /** Đánh dấu đã đưa vào email; trả về số tin (0 = lượt khác vừa gửi). */
    int markEmailed(Long userId, LocalDateTime createdSince, LocalDateTime now);

    /** Các tin được đánh dấu ở {@link #markEmailed} lúc `emailedAt` mà vẫn còn nhận hồ sơ, điểm cao trước. */
    List<JobMatchAlert> findOpenAlertsEmailedAt(Long userId, LocalDateTime emailedAt, LocalDateTime now);

    // ----- cài đặt

    JobAlertSettings getSettings(Long userId);

    /** Mọi userId đều có trong kết quả (chưa lưu thì là mặc định). */
    Map<Long, JobAlertSettings> getSettings(Collection<Long> userIds);

    void saveSettings(JobAlertSettings settings, LocalDateTime now);
}
