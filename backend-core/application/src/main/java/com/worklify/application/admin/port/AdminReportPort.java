package com.worklify.application.admin.port;

import com.worklify.application.admin.dto.AdminReportOverview.ApplicationProgress;
import com.worklify.application.admin.dto.AdminReportOverview.PlanRevenue;
import com.worklify.application.admin.dto.AdminReportOverview.RankedItem;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 * Truy vấn dữ liệu báo cáo cho admin (đọc nhiều bảng một lúc, nên đi thẳng xuống DB thay vì ghép từ các repository
 * của domain). Khoảng thời gian là [from, to). Các hàm find... trả mỗi dòng là map cột → giá trị, luôn có cột "status".
 */
public interface AdminReportPort {

    /** Cột: id, email, name, role, status, createdAt. */
    List<Map<String, Object>> findUsersCreatedBetween(LocalDateTime from, LocalDateTime to);

    /** Cột: id, title, company, location, workType, status, applications, createdAt. */
    List<Map<String, Object>> findJobsCreatedBetween(LocalDateTime from, LocalDateTime to);

    /** Cột: id, candidate, candidateEmail, job, company, status, appliedAt. */
    List<Map<String, Object>> findApplicationsBetween(LocalDateTime from, LocalDateTime to);

    /** Giao dịch đã thanh toán. Cột: id, email, name, role, tier, months, amount, status, paidAt. */
    List<Map<String, Object>> findPaymentsBetween(LocalDateTime from, LocalDateTime to);

    enum Metric { USERS, JOBS, APPLICATIONS, REVENUE }

    /** Tổng của một giờ; at là một thời điểm trong giờ đó (giờ Việt Nam). */
    record HourlyValue(LocalDateTime at, long value) {
    }

    /**
     * Số liệu gộp theo giờ, bỏ các giờ không có gì. Không gộp theo ngày ở SQL vì DB lưu giờ UTC: ngày của DB lệch
     * 7 tiếng so với ngày ở Việt Nam.
     */
    List<HourlyValue> hourly(Metric metric, LocalDateTime from, LocalDateTime to);

    ApplicationProgress applicationProgress(LocalDateTime from, LocalDateTime to);

    /** Doanh thu theo gói, cao nhất trước. */
    List<PlanRevenue> revenueByPlan(LocalDateTime from, LocalDateTime to);

    /** Công ty nhận nhiều đơn nhất (không tính đơn đã rút). */
    List<RankedItem> topCompanies(LocalDateTime from, LocalDateTime to, int limit);

    /** Lĩnh vực của tin nhận nhiều đơn nhất (không tính đơn đã rút). */
    List<RankedItem> topIndustries(LocalDateTime from, LocalDateTime to, int limit);
}
