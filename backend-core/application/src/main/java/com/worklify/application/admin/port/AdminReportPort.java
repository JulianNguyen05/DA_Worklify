package com.worklify.application.admin.port;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 * Truy vấn dữ liệu báo cáo cho admin (đọc nhiều bảng một lúc, nên đi thẳng xuống DB thay vì ghép từ các repository
 * của domain). Khoảng thời gian là [from, to). Mỗi dòng là map cột → giá trị, luôn có cột "status".
 */
public interface AdminReportPort {

    /** Cột: id, email, name, role, status, createdAt. */
    List<Map<String, Object>> findUsersCreatedBetween(LocalDateTime from, LocalDateTime to);

    /** Cột: id, title, company, location, workType, status, applications, createdAt. */
    List<Map<String, Object>> findJobsCreatedBetween(LocalDateTime from, LocalDateTime to);

    /** Cột: id, candidate, candidateEmail, job, company, status, appliedAt. */
    List<Map<String, Object>> findApplicationsBetween(LocalDateTime from, LocalDateTime to);
}
