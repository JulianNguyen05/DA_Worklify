package com.worklify.domain.interview.model;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

import java.time.Duration;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.regex.Pattern;

/** Lịch phỏng vấn của một đơn ứng tuyển. Mỗi đơn có tối đa một lịch; đổi lịch là sửa chính lịch đó. */
@Getter
@Builder
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class Interview {
    public static final int MIN_DURATION_MINUTES = 15;
    public static final int MAX_DURATION_MINUTES = 480;
    public static final int MAX_DAYS_AHEAD = 180;
    public static final int MAX_LOCATION_LENGTH = 500;
    public static final int MAX_TEXT_LENGTH = 1000;

    private static final Duration REMIND_BEFORE = Duration.ofHours(24);
    /** Lịch đặt gấp (còn dưới 24 giờ) thì nhắc trước 2 giờ. */
    private static final Duration REMIND_BEFORE_SHORT_NOTICE = Duration.ofHours(2);
    private static final Pattern WEB_LINK = Pattern.compile("(?i)https?://\\S+");

    private Long id;
    private Long applicationId;
    private LocalDateTime scheduledAt;
    private int durationMinutes;
    private InterviewMode mode;
    /** Địa chỉ (ONSITE) hoặc link họp (ONLINE); PHONE thì để trống. */
    private String location;
    /** Lời nhắn của nhà tuyển dụng (cần chuẩn bị gì, gặp ai...). */
    private String note;
    private InterviewStatus status;
    /** Lời nhắn của ứng viên khi xác nhận / lý do xin đổi lịch. */
    private String candidateMessage;
    private LocalDateTime respondedAt;
    /** Thời điểm cần gửi nhắc lịch; null = không cần nhắc hoặc đã nhắc. */
    private LocalDateTime remindAt;
    /** Tăng sau mỗi lần sửa hoặc trả lời, để không trả lời nhầm một lịch vừa bị đổi. */
    private int revision;
    private LocalDateTime createdAt;

    public static Interview schedule(Long applicationId, LocalDateTime scheduledAt, int durationMinutes,
                                     InterviewMode mode, String location, String note, LocalDateTime now) {
        Interview interview = Interview.builder().applicationId(applicationId).createdAt(now).build();
        interview.apply(scheduledAt, durationMinutes, mode, location, note, now);
        return interview;
    }

    /**
     * Sửa lịch. Giữ nguyên giờ và hình thức (chỉ thêm link, sửa lời nhắn...) thì lời xác nhận của ứng viên
     * vẫn còn hiệu lực; đổi giờ hoặc hình thức thì ứng viên phải trả lời lại.
     */
    public void reschedule(LocalDateTime scheduledAt, int durationMinutes, InterviewMode mode,
                           String location, String note, LocalDateTime now) {
        apply(scheduledAt, durationMinutes, mode, location, note, now);
    }

    public void confirm(String message, LocalDateTime now) {
        ensureUpcoming(now);
        if (status != InterviewStatus.PROPOSED) {
            throw new IllegalStateException(status == InterviewStatus.CONFIRMED
                    ? "Bạn đã xác nhận lịch phỏng vấn này rồi."
                    : "Bạn đã xin đổi lịch, vui lòng chờ nhà tuyển dụng gửi lịch mới.");
        }
        respond(InterviewStatus.CONFIRMED, limited(message, MAX_TEXT_LENGTH, "Lời nhắn"), now);
    }

    /** Xin đổi lịch được cả khi đã xác nhận (bận đột xuất), bắt buộc có lý do. */
    public void requestChange(String message, LocalDateTime now) {
        ensureUpcoming(now);
        if (status == InterviewStatus.CHANGE_REQUESTED) {
            throw new IllegalStateException("Bạn đã xin đổi lịch, vui lòng chờ nhà tuyển dụng gửi lịch mới.");
        }
        String reason = limited(message, MAX_TEXT_LENGTH, "Lời nhắn");
        if (reason == null) {
            throw new IllegalArgumentException("Vui lòng cho biết lý do và thời gian bạn có thể tham gia.");
        }
        respond(InterviewStatus.CHANGE_REQUESTED, reason, now);
        this.remindAt = null;
    }

    private void respond(InterviewStatus next, String message, LocalDateTime now) {
        this.status = next;
        this.candidateMessage = message;
        this.respondedAt = now;
        this.revision++;
    }

    private void ensureUpcoming(LocalDateTime now) {
        if (!scheduledAt.isAfter(now)) {
            throw new IllegalStateException("Lịch phỏng vấn này đã qua.");
        }
    }

    private void apply(LocalDateTime at, int duration, InterviewMode newMode, String newLocation, String newNote,
                       LocalDateTime now) {
        if (at == null || newMode == null) {
            throw new IllegalArgumentException("Vui lòng chọn ngày giờ và hình thức phỏng vấn.");
        }
        LocalDateTime time = at.truncatedTo(ChronoUnit.MINUTES);
        if (!time.isAfter(now)) {
            throw new IllegalArgumentException("Giờ phỏng vấn phải ở sau thời điểm hiện tại.");
        }
        if (time.isAfter(now.plusDays(MAX_DAYS_AHEAD))) {
            throw new IllegalArgumentException("Lịch phỏng vấn chỉ đặt trước tối đa " + MAX_DAYS_AHEAD + " ngày.");
        }
        if (duration < MIN_DURATION_MINUTES || duration > MAX_DURATION_MINUTES) {
            throw new IllegalArgumentException("Thời lượng phỏng vấn từ " + MIN_DURATION_MINUTES + " đến "
                    + MAX_DURATION_MINUTES + " phút.");
        }
        String place = newMode == InterviewMode.PHONE ? null : limited(newLocation, MAX_LOCATION_LENGTH, "Địa điểm");
        if (newMode == InterviewMode.ONSITE && place == null) {
            throw new IllegalArgumentException("Vui lòng nhập địa chỉ phỏng vấn.");
        }
        // Link hiện thành thẻ <a> ở trang của ứng viên nên chỉ nhận http(s), không nhận javascript:...
        if (newMode == InterviewMode.ONLINE && place != null && !WEB_LINK.matcher(place).matches()) {
            throw new IllegalArgumentException("Link phỏng vấn phải bắt đầu bằng http:// hoặc https://.");
        }
        String text = limited(newNote, MAX_TEXT_LENGTH, "Lời nhắn");

        // Địa chỉ khác hoặc buổi hẹn dài hơn thì ứng viên có thể không tới được: phải xác nhận lại. Link và lời nhắn thì không.
        boolean samePlace = newMode != InterviewMode.ONSITE || place.equalsIgnoreCase(this.location);
        boolean sameSlot = time.equals(this.scheduledAt) && newMode == this.mode && samePlace
                && duration <= this.durationMinutes
                && this.status != InterviewStatus.CHANGE_REQUESTED;
        this.scheduledAt = time;
        this.durationMinutes = duration;
        this.mode = newMode;
        this.location = place;
        this.note = text;
        this.revision++;
        if (!sameSlot) {
            this.status = InterviewStatus.PROPOSED;
            this.candidateMessage = null;
            this.respondedAt = null;
            this.remindAt = reminderTime(time, now);
        }
    }

    private static LocalDateTime reminderTime(LocalDateTime at, LocalDateTime now) {
        for (Duration before : new Duration[]{REMIND_BEFORE, REMIND_BEFORE_SHORT_NOTICE}) {
            if (at.minus(before).isAfter(now)) return at.minus(before);
        }
        return null; // sát giờ quá, lời mời vừa gửi đã là lời nhắc
    }

    private static String limited(String s, int max, String field) {
        String trimmed = s == null ? "" : s.strip();
        if (trimmed.length() > max) {
            throw new IllegalArgumentException(field + " tối đa " + max + " ký tự.");
        }
        return trimmed.isEmpty() ? null : trimmed;
    }
}
