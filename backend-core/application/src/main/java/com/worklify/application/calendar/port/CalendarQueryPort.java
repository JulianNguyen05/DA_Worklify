package com.worklify.application.calendar.port;

import com.worklify.application.calendar.dto.CalendarEventDto;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Đọc các mục của trang Lịch trong khoảng [from, to). Mỗi hàm là một truy vấn, luôn lọc theo id người dùng
 * nên không trả lịch của người khác.
 */
public interface CalendarQueryPort {

    /**
     * Lịch phỏng vấn của ứng viên. Đơn đã có kết quả trước giờ hẹn (buổi phỏng vấn coi như huỷ) không được trả;
     * có kết quả sau giờ hẹn thì vẫn giữ để xem lại.
     */
    List<CalendarEventDto> findCandidateInterviews(Long candidateId, LocalDateTime from, LocalDateTime to);

    /** Lịch phỏng vấn của mọi tin thuộc công ty của nhà tuyển dụng, cùng luật với ứng viên. */
    List<CalendarEventDto> findEmployerInterviews(Long employerId, LocalDateTime from, LocalDateTime to);

    /**
     * Hạn nộp của tin đã lưu còn nhận hồ sơ (đã duyệt, công ty không bị ẩn) mà ứng viên còn nộp được: tin đang có
     * đơn chưa rút / chưa bị từ chối thì bỏ qua.
     */
    List<CalendarEventDto> findSavedJobDeadlines(Long candidateId, LocalDateTime from, LocalDateTime to);

    /** Hạn nộp của tin đang mở thuộc công ty của nhà tuyển dụng. */
    List<CalendarEventDto> findEmployerJobDeadlines(Long employerId, LocalDateTime from, LocalDateTime to);
}
