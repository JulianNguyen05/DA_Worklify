package com.worklify.domain.job.model;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Getter
@Builder
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class JobPosting {
    private Long id;
    private Long companyId;
    private String title;
    private String description;
    private String requirements;
    private String salaryRange;
    // Khoảng lương dạng số (triệu VNĐ/tháng) để lọc; null = không rõ / thoả thuận.
    private Integer salaryMin;
    private Integer salaryMax;
    private String location;
    private String workType;
    private JobStatus status;
    // Lý do admin từ chối lần gần nhất (hiện cho nhà tuyển dụng); xoá khi được duyệt
    private String rejectionReason;
    private LocalDateTime createdAt;
    private LocalDateTime expiresAt;
    /** Lĩnh vực, một giá trị trong {@link JobIndustry#VALUES}; null = chưa phân loại. */
    private String industry;
    /** Lần admin duyệt gần nhất; tin đã từng được duyệt thì đóng rồi mở lại không phải duyệt lại. */
    private LocalDateTime approvedAt;

    // Factory Method: Tạo tin tuyển dụng mới, mặc định ở trạng thái PENDING chờ Admin duyệt
    public static JobPosting createNewJob(Long companyId, String title, String description,
                                          String requirements, String salaryRange,
                                          Integer salaryMin, Integer salaryMax,
                                          String location, String workType, LocalDateTime expiresAt) {
        if (companyId == null || title == null || title.trim().isEmpty()) {
            throw new IllegalArgumentException("Thiếu thông tin bắt buộc để tạo tin tuyển dụng.");
        }
        validateExpiry(expiresAt);
        JobPosting job = JobPosting.builder()
                .companyId(companyId)
                .title(title)
                .description(description)
                .requirements(requirements)
                .salaryRange(salaryRange)
                .location(location)
                .workType(workType)
                .status(JobStatus.PENDING)
                .createdAt(LocalDateTime.now())
                .expiresAt(expiresAt)
                .build();
        job.applySalary(salaryRange, salaryMin, salaryMax);
        return job;
    }

    // Business Behavior: Employer cập nhật tin → tự động về PENDING để Admin kiểm duyệt lại
    public void updateDetails(String title, String description, String requirements,
                              String salaryRange, Integer salaryMin, Integer salaryMax,
                              String location, String workType, LocalDateTime expiresAt) {
        if (title == null || title.trim().isEmpty()) {
            throw new IllegalArgumentException("Tiêu đề công việc không được để trống.");
        }
        if (this.status == JobStatus.CLOSED) {
            throw new IllegalStateException("Tin tuyển dụng đã đóng, không thể chỉnh sửa.");
        }
        validateExpiry(expiresAt);
        this.title = title;
        this.description = description;
        this.requirements = requirements;
        this.salaryRange = salaryRange;
        this.location = location;
        this.workType = workType;
        this.expiresAt = expiresAt;
        this.status = JobStatus.PENDING;
        // Nội dung mới chưa được duyệt: đóng rồi mở lại cũng phải chờ duyệt
        this.approvedAt = null;
        applySalary(salaryRange, salaryMin, salaryMax);
    }

    // Business Behavior: Admin duyệt tin
    public void publish() {
        if (this.status != JobStatus.PENDING) {
            throw new IllegalStateException("Chỉ có thể duyệt tin đang ở trạng thái PENDING.");
        }
        // Duyệt xong tin cũng không hiện với ai, trong khi NTD nhận thông báo "đang hiển thị với ứng viên"
        if (this.expiresAt != null && !this.expiresAt.isAfter(LocalDateTime.now())) {
            throw new IllegalStateException("Tin đã quá hạn nộp hồ sơ nên không duyệt được."
                    + " Hãy từ chối và ghi lý do để nhà tuyển dụng đặt hạn nộp mới.");
        }
        this.status = JobStatus.ACTIVE;
        this.rejectionReason = null;
        this.approvedAt = LocalDateTime.now();
    }

    /** Đặt lĩnh vực (null = để trống); giá trị ngoài danh sách cố định → IllegalArgumentException. */
    public void changeIndustry(String industry) {
        this.industry = JobIndustry.normalize(industry);
    }

    /** Điền lĩnh vực mặc định theo công ty cho tin chưa có. Trả về true nếu có thay đổi. */
    public boolean backfillIndustryFromCompany(String companyIndustry) {
        if (this.industry != null) {
            return false;
        }
        this.industry = JobIndustry.fromCompanyIndustry(companyIndustry);
        return this.industry != null;
    }

    /**
     * Nhà tuyển dụng mở lại tin đã đóng với hạn nộp mới (tối đa {@link #MAX_EXTEND_DAYS} ngày).
     * Tin đã từng được duyệt thì hiện lại ngay (ACTIVE); tin chưa từng được duyệt (đóng khi đang chờ hoặc
     * bị từ chối, hay tin cũ chưa ghi mốc duyệt) thì về PENDING chờ admin duyệt.
     * Trả về true nếu tin cần duyệt lại.
     */
    public boolean reopen(LocalDateTime newExpiresAt, LocalDateTime now) {
        if (this.status != JobStatus.CLOSED) {
            throw new IllegalStateException("Chỉ mở lại được tin đã đóng.");
        }
        if (newExpiresAt == null || !newExpiresAt.isAfter(now)) {
            throw new IllegalArgumentException("Hạn nộp mới phải sau thời điểm hiện tại.");
        }
        if (newExpiresAt.isAfter(now.plusDays(MAX_EXTEND_DAYS))) {
            throw new IllegalArgumentException("Hạn nộp tối đa " + MAX_EXTEND_DAYS + " ngày kể từ hôm nay.");
        }
        this.expiresAt = newExpiresAt;
        boolean needsReview = this.approvedAt == null;
        this.status = needsReview ? JobStatus.PENDING : JobStatus.ACTIVE;
        return needsReview;
    }

    // Business Behavior: Admin từ chối tin
    public void reject(String reason) {
        if (reason == null || reason.isBlank()) {
            throw new IllegalArgumentException("Vui lòng nhập lý do từ chối.");
        }
        if (this.status != JobStatus.PENDING) {
            throw new IllegalStateException("Chỉ có thể từ chối tin đang ở trạng thái PENDING.");
        }
        this.status = JobStatus.REJECTED;
        this.rejectionReason = reason.trim();
        this.approvedAt = null;
    }

    // Business Behavior: Employer/Admin đóng tin
    public void closeJob() {
        if (this.status == JobStatus.CLOSED) {
            throw new IllegalStateException("Tin tuyển dụng này đã ở trạng thái đóng.");
        }
        this.status = JobStatus.CLOSED;
    }

    /** Gia hạn tối đa bao xa so với hiện tại. */
    /** Hạn nộp xa nhất (tính từ hôm nay) khi tạo, sửa hoặc gia hạn tin. */
    public static final int MAX_EXTEND_DAYS = 365;

    /**
     * Nhà tuyển dụng gia hạn nộp hồ sơ cho tin đã duyệt (kể cả tin đã quá hạn). Nội dung tin không đổi
     * nên không phải gửi admin duyệt lại; muốn sửa nội dung thì dùng updateDetails (về PENDING).
     */
    public void extendDeadline(LocalDateTime newExpiresAt, LocalDateTime now) {
        if (this.status != JobStatus.ACTIVE) {
            throw new IllegalStateException("Chỉ gia hạn được tin đang hiển thị (đã được duyệt).");
        }
        if (newExpiresAt == null || !newExpiresAt.isAfter(now)) {
            throw new IllegalArgumentException("Hạn nộp mới phải sau thời điểm hiện tại.");
        }
        if (this.expiresAt != null && !newExpiresAt.isAfter(this.expiresAt)) {
            throw new IllegalArgumentException("Hạn nộp mới phải sau hạn hiện tại.");
        }
        if (newExpiresAt.isAfter(now.plusDays(MAX_EXTEND_DAYS))) {
            throw new IllegalArgumentException("Chỉ gia hạn tối đa " + MAX_EXTEND_DAYS + " ngày kể từ hôm nay.");
        }
        this.expiresAt = newExpiresAt;
    }

    /** Tin đang chiếm một chỗ trong hạn mức của gói: chờ duyệt hoặc đang hiển thị, và còn hạn nộp. */
    public boolean countsTowardOpenLimit(LocalDateTime now) {
        return (status == JobStatus.PENDING || status == JobStatus.ACTIVE)
                && (expiresAt == null || expiresAt.isAfter(now));
    }

    /**
     * Nội dung tin được xem công khai: đang hiển thị, hoặc đã đóng sau khi được duyệt (giữ link cũ). Tin đóng khi đang
     * chờ duyệt / bị từ chối thì chưa ai kiểm duyệt nội dung, không được công khai.
     */
    public boolean isPubliclyViewable() {
        return this.status == JobStatus.ACTIVE || (this.status == JobStatus.CLOSED && this.approvedAt != null);
    }

    /** Tin đang mở (đã duyệt) và chưa quá hạn nộp. */
    public boolean isOpenForApplications(LocalDateTime now) {
        return this.status == JobStatus.ACTIVE && (this.expiresAt == null || this.expiresAt.isAfter(now));
    }

    /** Điền salaryMin/salaryMax từ chuỗi salaryRange cho tin cũ chưa có. Trả về true nếu có thay đổi. */
    public boolean backfillSalaryFromRange() {
        if (this.salaryMin != null || this.salaryMax != null) {
            return false;
        }
        Integer[] parsed = parseSalaryRange(this.salaryRange);
        if (parsed == null) {
            return false;
        }
        this.salaryMin = parsed[0];
        this.salaryMax = parsed[1];
        return true;
    }

    /** Hạn nộp khi tạo / sửa tin: sau hiện tại và không quá {@link #MAX_EXTEND_DAYS} ngày (cùng giới hạn với gia hạn). */
    private static void validateExpiry(LocalDateTime expiresAt) {
        LocalDateTime now = LocalDateTime.now();
        if (expiresAt != null && !expiresAt.isAfter(now)) {
            throw new IllegalArgumentException("Hạn nộp hồ sơ phải sau thời điểm hiện tại.");
        }
        if (expiresAt != null && expiresAt.isAfter(now.plusDays(MAX_EXTEND_DAYS))) {
            throw new IllegalArgumentException("Hạn nộp hồ sơ tối đa " + MAX_EXTEND_DAYS + " ngày kể từ hôm nay.");
        }
    }

    private void applySalary(String salaryRange, Integer salaryMin, Integer salaryMax) {
        if ((salaryMin != null && salaryMin < 0) || (salaryMax != null && salaryMax < 0)) {
            throw new IllegalArgumentException("Mức lương không được âm.");
        }
        if (salaryMin != null && salaryMax != null && salaryMin > salaryMax) {
            throw new IllegalArgumentException("Mức lương tối thiểu không được lớn hơn mức lương tối đa.");
        }
        this.salaryMin = salaryMin;
        this.salaryMax = salaryMax;
        if (salaryMin == null && salaryMax == null) {
            backfillSalaryFromRange();
        }
    }

    // Số có từ 2 nhóm phân cách hàng nghìn ("15.000.000", "15,000,000") đọc trước, rồi tới số thường / số thập phân
    private static final Pattern NUMBER = Pattern.compile("\\d{1,3}(?:([.,])\\d{3})(?:\\1\\d{3})+(?!\\d)|\\d+(?:[.,]\\d+)?");
    // "25.000" (dấu chấm + đúng 3 chữ số) là hàng nghìn kiểu Việt Nam, không phải 25 phẩy 0
    private static final Pattern THOUSANDS = Pattern.compile("\\d{1,3}(?:[.,]\\d{3}){2,}|\\d{1,3}(?:\\.\\d{3})+");
    // Lương theo giờ / ngày / ca / tuần không quy được ra triệu mỗi tháng
    private static final Pattern NOT_MONTHLY = Pattern.compile("/\\s*(giờ|gio|h|ngày|ngay|ca|buổi|tuần|hour|day|shift|week)(?!\\p{L})|theo (giờ|ngày|ca|buổi)|mỗi (giờ|ngày|ca|buổi)");

    /**
     * Đọc khoảng lương (triệu VNĐ) từ chuỗi tự do: "15 - 25 triệu", "Lên đến 30 triệu", "Từ 10 triệu".
     * Bỏ qua lương ngoại tệ, lương theo giờ/ngày ("25.000đ/giờ") và chuỗi không có số ("Thoả thuận").
     * Trả về [min, max] hoặc null.
     */
    static Integer[] parseSalaryRange(String text) {
        if (text == null || text.isBlank()) {
            return null;
        }
        String lower = text.toLowerCase(Locale.ROOT);
        if (lower.contains("$") || lower.contains("usd") || NOT_MONTHLY.matcher(lower).find()) {
            return null;
        }
        List<Integer> values = new ArrayList<>();
        Matcher m = NUMBER.matcher(lower);
        while (m.find() && values.size() < 2) {
            String token = m.group();
            double v = THOUSANDS.matcher(token).matches()
                    ? Double.parseDouble(token.replaceAll("[.,]", ""))
                    : Double.parseDouble(token.replace(',', '.'));
            // Số viết đủ đơn vị đồng (vd 15000000) → đổi sang triệu
            if (v >= 100_000) {
                v = v / 1_000_000d;
            }
            if (v > 1000) {
                return null; // không giống mức lương theo triệu
            }
            values.add((int) Math.round(v));
        }
        if (values.isEmpty()) {
            return null;
        }
        if (values.size() == 2) {
            int a = values.get(0), b = values.get(1);
            return new Integer[]{Math.min(a, b), Math.max(a, b)};
        }
        int v = values.get(0);
        if (lower.contains("đến") || lower.contains("tới") || lower.contains("up to")) {
            return new Integer[]{null, v};
        }
        if (lower.contains("từ") || lower.contains("trên") || lower.contains("from")) {
            return new Integer[]{v, null};
        }
        return new Integer[]{v, v};
    }
}
