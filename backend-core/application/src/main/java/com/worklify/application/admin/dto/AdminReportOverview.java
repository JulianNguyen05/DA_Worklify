package com.worklify.application.admin.dto;

import java.time.LocalDate;
import java.util.List;

/**
 * Số liệu tổng hợp của trang báo cáo trong [from, to], kèm kỳ liền trước dài bằng nhau để so sánh.
 * Đơn ứng tuyển không tính đơn đã rút; doanh thu là giao dịch đã thanh toán, tính theo lúc thanh toán (VNĐ).
 */
public record AdminReportOverview(LocalDate from, LocalDate to, LocalDate previousFrom, LocalDate previousTo,
                                  Totals totals, Totals previous, Interval interval, List<Bucket> buckets,
                                  ApplicationProgress applicationProgress, List<PlanRevenue> revenueByPlan,
                                  List<RankedItem> topCompanies, List<RankedItem> topIndustries) {

    /** Độ rộng một cột trên biểu đồ. */
    public enum Interval { DAY, WEEK, MONTH }

    public record Totals(long users, long jobs, long applications, long revenue) {
    }

    /** Một cột trên biểu đồ, từ ngày from tới hết ngày to. */
    public record Bucket(LocalDate from, LocalDate to, long users, long jobs, long applications, long revenue) {
    }

    /**
     * Các đơn nộp trong kỳ đã đi tới đâu (tính tới hiện tại). total không gồm withdrawn. Nhà tuyển dụng có thể nhận
     * thẳng không qua phỏng vấn, nên interviewed không chắc lớn hơn accepted.
     */
    public record ApplicationProgress(long total, long viewed, long interviewed, long accepted, long rejected,
                                      long withdrawn) {
    }

    /** role: vai trò của người mua (gói ứng viên và gói nhà tuyển dụng cùng tên nhưng khác giá). */
    public record PlanRevenue(String role, String tier, long payments, long amount) {
    }

    /** name null = chưa có thông tin (tin chưa phân lĩnh vực). */
    public record RankedItem(String name, long value) {
    }
}
