package com.worklify.application.job.service.impl;

import com.worklify.application.common.port.JdParsingPort;
import com.worklify.application.job.dto.ParsedJdResponse;
import com.worklify.application.job.service.JdImportService;
import com.worklify.domain.job.model.JobIndustry;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

@Service
@RequiredArgsConstructor
public class JdImportServiceImpl implements JdImportService {

    private final JdParsingPort jdParsingPort;

    // Cố ý không có @Transactional: đọc JD có thể mất hàng chục giây, không giữ kết nối DB trong lúc chờ
    @Override
    public ParsedJdResponse importJd(MultipartFile file, String text) {
        boolean hasFile = file != null && !file.isEmpty();
        boolean hasText = text != null && !text.isBlank();
        if (hasFile == hasText) {
            throw new IllegalArgumentException("Hãy dán nội dung JD hoặc chọn một file.");
        }
        if (hasText && text.length() > MAX_TEXT_LENGTH) {
            throw new IllegalArgumentException("Nội dung JD tối đa 20.000 ký tự.");
        }
        ParsedJdResponse jd = hasFile ? jdParsingPort.extractJd(file, null) : jdParsingPort.extractJd(null, text);
        if (jd.industry() == null || JobIndustry.VALUES.contains(jd.industry())) {
            return jd;
        }
        // Lĩnh vực ngoài danh sách thì bỏ, nếu không ô chọn trên form sẽ trống mà vẫn báo là đã điền
        return new ParsedJdResponse(jd.title(), jd.location(), jd.workType(), null, jd.salaryMin(), jd.salaryMax(),
                jd.salaryText(), jd.deadline(), jd.description(), jd.requirements(), jd.extractionMethod(), jd.warnings());
    }
}
