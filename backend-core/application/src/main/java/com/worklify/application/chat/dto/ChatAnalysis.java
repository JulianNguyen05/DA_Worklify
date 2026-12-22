package com.worklify.application.chat.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/** Kết quả backend-ml POST /agent/chat/analyze: ý định và bộ lọc tìm việc trích từ câu hỏi. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ChatAnalysis {
    public static final String GUIDE = "GUIDE";
    public static final String JOB_SEARCH = "JOB_SEARCH";
    public static final String PROFILE_MATCH = "PROFILE_MATCH";

    /** GUIDE | JOB_SEARCH | PROFILE_MATCH */
    private String intent;
    private List<String> keywords;
    private String location;
    private String workType;
    private Integer salaryMin;
    private Integer salaryMax;
    /** Lĩnh vực trong danh sách JobIndustry (backend-ml tự nhận ra, ví dụ "ngành ngân hàng"), null = không lọc. */
    private String industry;

    public static ChatAnalysis guide() {
        return ChatAnalysis.builder().intent(GUIDE).keywords(List.of()).build();
    }
}
