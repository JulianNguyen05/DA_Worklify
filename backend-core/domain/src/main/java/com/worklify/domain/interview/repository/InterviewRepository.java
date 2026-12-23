package com.worklify.domain.interview.repository;

import com.worklify.domain.interview.model.Interview;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;

public interface InterviewRepository {
    /** Tạo lịch mới; mỗi đơn chỉ có một lịch (khoá unique application_id). */
    Interview create(Interview interview);

    Optional<Interview> findByApplicationId(Long applicationId);

    /** Lịch của nhiều đơn, khoá là id đơn; đơn chưa có lịch thì không có trong Map. */
    Map<Long, Interview> findAllByApplicationIds(Collection<Long> applicationIds);

    /** Ghi lịch đã sửa, chỉ khi trong DB vẫn đang ở `expectedRevision`. false = vừa có người khác đổi. */
    boolean updateSchedule(Interview interview, int expectedRevision);

    /** Ghi câu trả lời của ứng viên, chỉ khi trong DB vẫn đang ở `expectedRevision`. */
    boolean updateResponse(Interview interview, int expectedRevision);

    /** Đơn có lịch tới giờ nhắc: đơn còn ở bước phỏng vấn và chưa tới giờ hẹn. */
    List<Long> findApplicationIdsDueForReminder(LocalDateTime now, int limit);

    /** Nhận việc nhắc lịch (xoá mốc nhắc). false = lịch vừa đổi hoặc nơi khác đã nhắc. */
    boolean claimReminder(Long interviewId, LocalDateTime remindAt);
}
