package com.worklify.application.job;

import com.worklify.application.common.port.JdParsingPort;
import com.worklify.application.job.dto.ParsedJdResponse;
import com.worklify.application.job.service.JdImportService;
import com.worklify.application.job.service.impl.JdImportServiceImpl;
import org.junit.jupiter.api.Test;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class JdImportServiceTest {

    private final JdParsingPort port = mock(JdParsingPort.class);
    private final JdImportService service = new JdImportServiceImpl(port);

    private static ParsedJdResponse jd(String industry) {
        return new ParsedJdResponse("Kế toán", null, null, industry, 10, 15, null, null, "a", "b", "RULE_BASED", List.of());
    }

    @Test
    void needsExactlyOneSource() {
        MultipartFile file = mock(MultipartFile.class); // isEmpty() = false
        assertThatThrownBy(() -> service.importJd(null, "  ")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.importJd(file, "nội dung")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.importJd(null, "a".repeat(JdImportService.MAX_TEXT_LENGTH + 1)))
                .isInstanceOf(IllegalArgumentException.class);
        verifyNoInteractions(port);
    }

    @Test
    void keepsKnownIndustryAndDropsUnknownOne() {
        when(port.extractJd(null, "x")).thenReturn(jd("Kế toán - Kiểm toán"));
        when(port.extractJd(null, "y")).thenReturn(jd("Phi hành gia"));
        assertThat(service.importJd(null, "x").industry()).isEqualTo("Kế toán - Kiểm toán");
        assertThat(service.importJd(null, "y")).isEqualTo(jd(null));
    }
}
