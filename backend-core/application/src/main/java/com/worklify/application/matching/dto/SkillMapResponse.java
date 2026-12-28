package com.worklify.application.matching.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * Bản đồ kỹ năng: điểm của hồ sơ với các tin đang mở, đủ dữ liệu để giao diện tính "học thêm kỹ năng X thì sao".
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SkillMapResponse {

    /** Số tin đang mở trên Worklify; lớn hơn {@code jobs.size()} khi vượt giới hạn chấm một lần. */
    private long totalOpenJobs;
    private List<Job> jobs;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Job {
        private Long id;
        private String title;
        private String companyName;
        private String location;
        private String salaryRange;
        private String workType;
        private SkillMapScore match;
    }
}
