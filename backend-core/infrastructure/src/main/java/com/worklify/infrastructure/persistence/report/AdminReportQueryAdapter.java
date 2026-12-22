package com.worklify.infrastructure.persistence.report;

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
