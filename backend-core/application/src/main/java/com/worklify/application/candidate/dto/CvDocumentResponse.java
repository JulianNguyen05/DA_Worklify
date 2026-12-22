package com.worklify.application.candidate.dto;

import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@Builder
public class CvDocumentResponse {
    private Long id;
    private Long candidateId;
    private String filePath;
    private String fileName;
    private String rawText;
    private Boolean isGenerated;
    private LocalDateTime createdAt;
    private String thumbnailPath;
    private String digitalPdfPath;
    /** Chỉ có ở API chi tiết CV: CV đã nằm trong đơn ứng tuyển thì không sửa nội dung được nữa. */
    private Boolean usedInApplications;
}