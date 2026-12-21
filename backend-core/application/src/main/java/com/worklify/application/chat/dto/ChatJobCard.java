package com.worklify.application.chat.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/** Thẻ tin tuyển dụng hiện dưới câu trả lời của chatbot (dữ liệu thật từ DB). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ChatJobCard {
    private Long id;
    private String title;
    private String companyName;
    private String logoUrl;
    private String location;
    private String salaryRange;
    private String workType;
    /** false nếu tin đã đóng / hết hạn kể từ lúc chatbot gợi ý (khi xem lại lịch sử). */
    private boolean openForApplications;
}
