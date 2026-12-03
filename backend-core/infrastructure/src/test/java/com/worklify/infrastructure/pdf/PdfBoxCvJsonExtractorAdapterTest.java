package com.worklify.infrastructure.pdf;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.worklify.application.candidate.CvPdfMarker;
import com.worklify.application.candidate.port.CvPdfImportPort.EmbeddedCvJson;
import com.worklify.application.candidate.port.CvPdfImportPort.Source;
import com.worklify.application.common.exception.CvPdfImportException;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDDocumentNameDictionary;
import org.apache.pdfbox.pdmodel.PDEmbeddedFilesNameTreeNode;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.common.filespecification.PDComplexFileSpecification;
import org.apache.pdfbox.pdmodel.common.filespecification.PDEmbeddedFile;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class PdfBoxCvJsonExtractorAdapterTest {

    private final PdfBoxCvJsonExtractorAdapter extractor = new PdfBoxCvJsonExtractorAdapter(new ObjectMapper());

    /** Tạo PDF 1 trang, nhúng các file (tên -> nội dung), có thể kèm marker của Worklify. */
    private static byte[] pdf(boolean worklifyMarker, Map<String, String> files) throws IOException {
        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            doc.addPage(new PDPage());
            if (worklifyMarker) {
                doc.getDocumentInformation().setKeywords(CvPdfMarker.CV_MARKER);
            }
            if (!files.isEmpty()) {
                Map<String, PDComplexFileSpecification> specs = new LinkedHashMap<>();
                for (Map.Entry<String, String> f : files.entrySet()) {
                    byte[] bytes = f.getValue().getBytes(StandardCharsets.UTF_8);
                    PDEmbeddedFile embedded = new PDEmbeddedFile(doc, new ByteArrayInputStream(bytes));
                    embedded.setSize(bytes.length);
                    PDComplexFileSpecification spec = new PDComplexFileSpecification();
                    spec.setFile(f.getKey());
                    spec.setEmbeddedFile(embedded);
                    specs.put(f.getKey(), spec);
                }
                PDEmbeddedFilesNameTreeNode tree = new PDEmbeddedFilesNameTreeNode();
                tree.setNames(specs);
                PDDocumentNameDictionary names = new PDDocumentNameDictionary(doc.getDocumentCatalog());
                names.setEmbeddedFiles(tree);
                doc.getDocumentCatalog().setNames(names);
            }
            doc.save(out);
            return out.toByteArray();
        }
    }

    @Test
    void pdfCuaWorklifyTraVeJsonGoc() throws IOException {
        String json = "{\"settings\":{},\"layout\":{},\"data\":{\"personalInfo\":{\"fullName\":\"An\"}}}";
        EmbeddedCvJson result = extractor.extractEmbeddedCvJson(pdf(true, Map.of(CvPdfMarker.EMBEDDED_FILE_NAME, json)));
        assertThat(result.source()).isEqualTo(Source.WORKLIFY);
        assertThat(result.json()).isEqualTo(json);
    }

    @Test
    void pdfCuaTrinhTaoKhacTraVeJsonNhungKem() throws IOException {
        Map<String, String> files = new LinkedHashMap<>();
        files.put("notes.json", "{\"x\":1}");
        files.put("resume.json", "{\"basics\":{\"name\":\"Bình\"}}");
        EmbeddedCvJson result = extractor.extractEmbeddedCvJson(pdf(false, files));
        assertThat(result.source()).isEqualTo(Source.EXTERNAL);
        assertThat(result.fileName()).isEqualTo("resume.json");   // ưu tiên tên có "resume"/"cv"
        assertThat(result.json()).contains("Bình");
    }

    @Test
    void boQuaFileKhongPhaiJsonHopLe() throws IOException {
        Map<String, String> files = new LinkedHashMap<>();
        files.put("cv.json", "không phải json");
        files.put("data.json", "[1, 2]");
        assertThatThrownBy(() -> extractor.extractEmbeddedCvJson(pdf(false, files)))
                .isInstanceOf(CvPdfImportException.class)
                .hasMessageContaining("Nhập từ CV có sẵn");
    }

    @Test
    void pdfThuongKhongCoJsonThiGoiYDungChucNangDocCv() throws IOException {
        assertThatThrownBy(() -> extractor.extractEmbeddedCvJson(pdf(false, Map.of())))
                .isInstanceOf(CvPdfImportException.class)
                .hasMessageContaining("không chứa dữ liệu CV ẩn");
    }

    @Test
    void pdfCoMarkerWorklifyNhungMatFileDuLieu() throws IOException {
        assertThatThrownBy(() -> extractor.extractEmbeddedCvJson(pdf(true, Map.of())))
                .hasMessageContaining(CvPdfMarker.EMBEDDED_FILE_NAME);
    }

    @Test
    void fileHongBaoLoi() {
        assertThatThrownBy(() -> extractor.extractEmbeddedCvJson("abc".getBytes()))
                .isInstanceOf(CvPdfImportException.class);
    }
}
