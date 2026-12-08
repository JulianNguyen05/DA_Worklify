package com.worklify.application.referencedata.dto;

import com.worklify.domain.referencedata.model.SuggestionStatus;
import com.worklify.domain.referencedata.model.SuggestionType;
import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@Builder
public class SuggestionResponse {
    private Long id;
    private String type;
    private String name;
    private Long requestedByUserId;
    // Chỉ điền ở trang admin để biết ai gửi đề xuất
    private String requesterEmail;
    private String requesterName;
    private SuggestionType requestType;
    private Long targetReferenceValueId;
    private SuggestionStatus status;
    private Long reviewedByAdminId;
    private String reviewNote;
    private LocalDateTime createdAt;
    private LocalDateTime reviewedAt;
}