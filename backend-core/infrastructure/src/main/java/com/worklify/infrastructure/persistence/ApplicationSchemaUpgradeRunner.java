package com.worklify.infrastructure.persistence;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Khi khởi động: đưa bảng applications của DB cũ về dạng cho phép nộp lại.
 * <ul>
 *   <li>Đơn cũ có attempt_no = 0 (cột vừa được ddl-auto thêm) → 1.</li>
 *   <li>Gỡ khoá unique cũ trên đúng (job_id, candidate_id); khoá mới (job_id, candidate_id, attempt_no)
 *       vẫn giữ index cho khoá ngoại job_id. DB cũ có thể có 2 khoá trùng nhau (một do ddl-auto đặt tên ngẫu nhiên).</li>
 * </ul>
 * ddl-auto: update không tự xoá constraint, nên phải làm ở đây. Chạy lại nhiều lần không sao; lỗi chỉ ghi log.
 */
@Slf4j
@Component
@Order(0)
@RequiredArgsConstructor
public class ApplicationSchemaUpgradeRunner implements ApplicationRunner {

    private final JdbcTemplate jdbc;

    @Override
    public void run(ApplicationArguments args) {
        try {
            int fixed = jdbc.update("UPDATE applications SET attempt_no = 1 WHERE attempt_no IS NULL OR attempt_no < 1");
            if (fixed > 0) {
                log.info("Đã đánh số lần nộp cho {} đơn ứng tuyển cũ", fixed);
            }
            for (String index : legacyUniqueIndexes()) {
                // Tên index lấy từ information_schema (không phải dữ liệu người dùng); vẫn bọc backtick
                jdbc.execute("ALTER TABLE applications DROP INDEX `" + index.replace("`", "") + "`");
                log.info("Đã gỡ khoá unique cũ {} (job_id, candidate_id) để ứng viên nộp lại được", index);
            }
        } catch (Exception e) {
            log.warn("Không nâng cấp được bảng applications cho tính năng nộp lại: {}", e.getMessage());
        }
    }

    /** Các index unique của applications có đúng hai cột job_id, candidate_id. */
    private List<String> legacyUniqueIndexes() {
        List<Map<String, Object>> rows = jdbc.queryForList("""
                SELECT INDEX_NAME, COLUMN_NAME FROM information_schema.STATISTICS
                WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'applications' AND NON_UNIQUE = 0
                  AND INDEX_NAME <> 'PRIMARY'
                ORDER BY INDEX_NAME, SEQ_IN_INDEX""");
        Map<String, List<String>> columnsByIndex = rows.stream().collect(Collectors.groupingBy(
                r -> String.valueOf(r.get("INDEX_NAME")),
                Collectors.mapping(r -> String.valueOf(r.get("COLUMN_NAME")).toLowerCase(), Collectors.toList())));
        return columnsByIndex.entrySet().stream()
                .filter(e -> e.getValue().size() == 2
                        && e.getValue().containsAll(List.of("job_id", "candidate_id")))
                .map(Map.Entry::getKey)
                .toList();
    }
}
