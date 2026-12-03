package com.worklify.application.candidate.dto;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class CvDigitalImportResponse {
    // JSON nhúng trong PDF. source = WORKLIFY: đúng {settings, layout, data}, FE JSON.parse là dùng được.
    // source = EXTERNAL: JSON của trình tạo CV khác (vd JSON Resume), FE chuyển sang dữ liệu Worklify
    // (components/cv-builder/shared/mapExternalCvJson.js).
    private String rawText;
    private String source;
    private String embeddedFileName;
}
