package com.worklify.application.matching.dto;

import java.util.Map;

/** Điểm phù hợp của một trang danh sách tin: jobId → điểm. Hồ sơ còn trống thì profileReady = false và không có điểm. */
public record JobScoresResponse(boolean profileReady, Map<Long, Double> scores) {
}
