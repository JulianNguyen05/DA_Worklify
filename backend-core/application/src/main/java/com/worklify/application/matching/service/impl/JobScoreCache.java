package com.worklify.application.matching.service.impl;

import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Nhớ điểm đã chấm trong bộ nhớ (một bản backend). Khoá gồm mã băm nội dung hồ sơ và nội dung tin, nên sửa hồ sơ hoặc sửa
 * tin là tự chấm lại, không cần xoá. Hết hạn sau 1 giờ để theo kịp khi backend-ml đổi cách tính điểm.
 */
@Component
public class JobScoreCache {

    private static final int MAX_ENTRIES = 20_000;
    private static final long TTL_NANOS = Duration.ofHours(1).toNanos();

    private record Scored(double score, long savedAt) {
    }

    private final Map<String, Scored> entries = new LinkedHashMap<>(256, 0.75f, true) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, Scored> eldest) {
            return size() > MAX_ENTRIES;
        }
    };

    synchronized Double get(String key) {
        Scored entry = entries.get(key);
        if (entry != null && System.nanoTime() - entry.savedAt() > TTL_NANOS) {
            entries.remove(key);
            return null;
        }
        return entry == null ? null : entry.score();
    }

    synchronized void put(String key, double score) {
        entries.put(key, new Scored(score, System.nanoTime()));
    }
}
