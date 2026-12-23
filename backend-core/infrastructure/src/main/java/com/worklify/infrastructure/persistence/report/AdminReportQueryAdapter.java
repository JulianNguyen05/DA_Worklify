package com.worklify.infrastructure.persistence.report;

import com.worklify.application.admin.dto.AdminReportOverview.ApplicationProgress;
import com.worklify.application.admin.dto.AdminReportOverview.PlanRevenue;
import com.worklify.application.admin.dto.AdminReportOverview.RankedItem;
import com.worklify.application.admin.port.AdminReportPort;
import jakarta.persistence.EntityManager;
import jakarta.persistence.Query;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Câu SQL báo cáo (chỉ đọc). Thứ tự cột trong SELECT khớp với mảng tên cột truyền vào {@link #query}. */
@Component
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdminReportQueryAdapter implements AdminReportPort {

    private final EntityManager entityManager;

    @Override
    public List<Map<String, Object>> findUsersCreatedBetween(LocalDateTime from, LocalDateTime to) {
        return query("""
                SELECT u.id, u.email, COALESCE(cp.full_name, co.company_name), u.role, u.status, u.created_at
                FROM users u
                LEFT JOIN candidate_profiles cp ON cp.user_id = u.id
                LEFT JOIN company_profiles co ON co.user_id = u.id
                WHERE u.created_at >= :from AND u.created_at < :to
                ORDER BY u.created_at, u.id
                """, from, to, "id", "email", "name", "role", "status", "createdAt");
    }

    @Override
    public List<Map<String, Object>> findJobsCreatedBetween(LocalDateTime from, LocalDateTime to) {
        return query("""
                SELECT j.id, j.title, c.company_name, j.location, j.work_type, j.status,
                       (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id AND a.status <> 'WITHDRAWN'), j.created_at
                FROM job_postings j
                JOIN company_profiles c ON c.id = j.company_id
                WHERE j.created_at >= :from AND j.created_at < :to
                ORDER BY j.created_at, j.id
                """, from, to, "id", "title", "company", "location", "workType", "status", "applications", "createdAt");
    }

    @Override
    public List<Map<String, Object>> findApplicationsBetween(LocalDateTime from, LocalDateTime to) {
        // applications.candidate_id là ID người dùng
        return query("""
                SELECT a.id, cp.full_name, u.email, j.title, c.company_name, a.status, a.applied_at
                FROM applications a
                JOIN users u ON u.id = a.candidate_id
                LEFT JOIN candidate_profiles cp ON cp.user_id = a.candidate_id
                JOIN job_postings j ON j.id = a.job_id
                JOIN company_profiles c ON c.id = j.company_id
                WHERE a.applied_at >= :from AND a.applied_at < :to
                ORDER BY a.applied_at, a.id
                """, from, to, "id", "candidate", "candidateEmail", "job", "company", "status", "appliedAt");
    }

    @Override
    public List<Map<String, Object>> findPaymentsBetween(LocalDateTime from, LocalDateTime to) {
        return query("""
                SELECT p.id, u.email, COALESCE(cp.full_name, co.company_name), u.role, p.tier, p.months, p.amount,
                       p.status, p.paid_at
                FROM payment_transactions p
                JOIN users u ON u.id = p.user_id
                LEFT JOIN candidate_profiles cp ON cp.user_id = u.id
                LEFT JOIN company_profiles co ON co.user_id = u.id
                WHERE p.status = 'PAID' AND p.paid_at >= :from AND p.paid_at < :to
                ORDER BY p.paid_at, p.id
                """, from, to, "id", "email", "name", "role", "tier", "months", "amount", "status", "paidAt");
    }

    @Override
    public List<HourlyValue> hourly(Metric metric, LocalDateTime from, LocalDateTime to) {
        return switch (metric) {
            case USERS -> hourly("users", "created_at", "COUNT(*)", "1 = 1", from, to);
            case JOBS -> hourly("job_postings", "created_at", "COUNT(*)", "1 = 1", from, to);
            case APPLICATIONS -> hourly("applications", "applied_at", "COUNT(*)", "status <> 'WITHDRAWN'", from, to);
            case REVENUE -> hourly("payment_transactions", "paid_at", "SUM(amount)", "status = 'PAID'", from, to);
        };
    }

    /** Tên bảng, cột và điều kiện chỉ nhận hằng số ở trên, không nhận dữ liệu người dùng. */
    private List<HourlyValue> hourly(String table, String time, String value, String condition,
                                     LocalDateTime from, LocalDateTime to) {
        // MIN(...) trả một thời điểm thật để driver đổi sang giờ Việt Nam, thay vì ngày + giờ thô của DB
        String sql = "SELECT MIN(" + time + "), " + value + " FROM " + table
                + " WHERE " + condition + " AND " + time + " >= :from AND " + time + " < :to"
                + " GROUP BY CAST(" + time + " AS DATE), EXTRACT(HOUR FROM " + time + ")";
        return rows(sql, from, to).stream()
                .map(r -> new HourlyValue((LocalDateTime) normalize(r[0]), number(r[1])))
                .toList();
    }

    @Override
    public ApplicationProgress applicationProgress(LocalDateTime from, LocalDateTime to) {
        Object[] r = rows("""
                SELECT SUM(CASE WHEN a.status <> 'WITHDRAWN' THEN 1 ELSE 0 END),
                       SUM(CASE WHEN a.status NOT IN ('PENDING', 'WITHDRAWN') THEN 1 ELSE 0 END),
                       SUM(CASE WHEN a.status = 'INTERVIEW_SCHEDULED' OR i.id IS NOT NULL THEN 1 ELSE 0 END),
                       SUM(CASE WHEN a.status = 'ACCEPTED' THEN 1 ELSE 0 END),
                       SUM(CASE WHEN a.status = 'REJECTED' THEN 1 ELSE 0 END),
                       SUM(CASE WHEN a.status = 'WITHDRAWN' THEN 1 ELSE 0 END)
                FROM applications a
                LEFT JOIN interviews i ON i.application_id = a.id
                WHERE a.applied_at >= :from AND a.applied_at < :to
                """, from, to).get(0);
        return new ApplicationProgress(number(r[0]), number(r[1]), number(r[2]), number(r[3]), number(r[4]), number(r[5]));
    }

    @Override
    public List<PlanRevenue> revenueByPlan(LocalDateTime from, LocalDateTime to) {
        return rows("""
                SELECT u.role, p.tier, COUNT(*), SUM(p.amount)
                FROM payment_transactions p
                JOIN users u ON u.id = p.user_id
                WHERE p.status = 'PAID' AND p.paid_at >= :from AND p.paid_at < :to
                GROUP BY u.role, p.tier
                ORDER BY SUM(p.amount) DESC, u.role, p.tier
                """, from, to).stream()
                .map(r -> new PlanRevenue(String.valueOf(r[0]), String.valueOf(r[1]), number(r[2]), number(r[3])))
                .toList();
    }

    @Override
    public List<RankedItem> topCompanies(LocalDateTime from, LocalDateTime to, int limit) {
        return ranked("""
                SELECT c.company_name, COUNT(*)
                FROM applications a
                JOIN job_postings j ON j.id = a.job_id
                JOIN company_profiles c ON c.id = j.company_id
                WHERE a.status <> 'WITHDRAWN' AND a.applied_at >= :from AND a.applied_at < :to
                GROUP BY c.id, c.company_name
                ORDER BY COUNT(*) DESC, c.company_name
                """, from, to, limit);
    }

    @Override
    public List<RankedItem> topIndustries(LocalDateTime from, LocalDateTime to, int limit) {
        return ranked("""
                SELECT j.industry, COUNT(*)
                FROM applications a
                JOIN job_postings j ON j.id = a.job_id
                WHERE a.status <> 'WITHDRAWN' AND a.applied_at >= :from AND a.applied_at < :to
                GROUP BY j.industry
                ORDER BY COUNT(*) DESC, j.industry
                """, from, to, limit);
    }

    private List<RankedItem> ranked(String sql, LocalDateTime from, LocalDateTime to, int limit) {
        return rows(sql, from, to).stream().limit(limit)
                .map(r -> new RankedItem((String) r[0], number(r[1])))
                .toList();
    }

    @SuppressWarnings("unchecked")
    private List<Object[]> rows(String sql, LocalDateTime from, LocalDateTime to) {
        return entityManager.createNativeQuery(sql).setParameter("from", from).setParameter("to", to).getResultList();
    }

    /** SUM trên không dòng nào trả null. */
    private static long number(Object value) {
        return value == null ? 0 : ((Number) value).longValue();
    }

    private List<Map<String, Object>> query(String sql, LocalDateTime from, LocalDateTime to, String... columns) {
        Query q = entityManager.createNativeQuery(sql);
        q.setParameter("from", from);
        q.setParameter("to", to);
        List<?> result = q.getResultList();
        List<Map<String, Object>> rows = new ArrayList<>(result.size());
        for (Object r : result) {
            Object[] values = (Object[]) r;
            Map<String, Object> row = new LinkedHashMap<>();
            for (int i = 0; i < columns.length; i++) {
                row.put(columns[i], normalize(values[i]));
            }
            rows.add(row);
        }
        return rows;
    }

    private static Object normalize(Object value) {
        if (value instanceof Timestamp ts) return ts.toLocalDateTime();
        if (value instanceof Number n && !(value instanceof Long)) return n.longValue();
        return value;
    }
}
