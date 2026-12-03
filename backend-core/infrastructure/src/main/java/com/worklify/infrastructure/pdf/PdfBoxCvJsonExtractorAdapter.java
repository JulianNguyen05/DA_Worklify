package com.worklify.infrastructure.pdf;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.worklify.application.candidate.CvPdfMarker;
import com.worklify.application.candidate.port.CvPdfImportPort;
import com.worklify.application.common.exception.CvPdfImportException;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDDocumentInformation;
import org.apache.pdfbox.pdmodel.PDDocumentNameDictionary;
import org.apache.pdfbox.pdmodel.common.PDNameTreeNode;
import org.apache.pdfbox.pdmodel.common.filespecification.PDComplexFileSpecification;
import org.apache.pdfbox.pdmodel.common.filespecification.PDEmbeddedFile;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Đọc JSON CV nhúng trong PDF (embedded file):
 * <ul>
 *   <li>PDF do Worklify xuất: có marker WORKLIFY_CV_V1 ở Keywords và file cv-data.json → trả nguyên (WORKLIFY).</li>
 *   <li>PDF do trình tạo CV khác xuất mà có nhúng file JSON (vd resume.json theo chuẩn JSON Resume) → trả JSON
 *       đó (EXTERNAL), frontend tự chuyển sang dữ liệu Worklify.</li>
 * </ul>
 * PDF không có JSON nào thì báo lỗi, gợi ý dùng chức năng đọc CV thường (/cvs/extract).
 */
@Component
public class PdfBoxCvJsonExtractorAdapter implements CvPdfImportPort {

    private static final Logger log = LoggerFactory.getLogger(PdfBoxCvJsonExtractorAdapter.class);
    /** JSON CV thật chỉ vài chục KB; chặn file nhúng quá lớn (vd file nén "bom" giải nén ra hàng trăm MB). */
    static final int MAX_JSON_BYTES = 2 * 1024 * 1024;

    private final ObjectMapper objectMapper;

    public PdfBoxCvJsonExtractorAdapter(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    @Override
    public EmbeddedCvJson extractEmbeddedCvJson(byte[] pdfBytes) {
        try (PDDocument doc = Loader.loadPDF(pdfBytes)) {
            Map<String, PDComplexFileSpecification> files = embeddedFiles(doc);

            if (isWorklifyPdf(doc)) {
                PDComplexFileSpecification spec = files.get(CvPdfMarker.EMBEDDED_FILE_NAME);
                if (spec == null) {
                    throw new CvPdfImportException(
                            "Không tìm thấy dữ liệu CV ẩn (" + CvPdfMarker.EMBEDDED_FILE_NAME + ") bên trong file PDF này.");
                }
                String json = readJson(spec);
                if (json == null) {
                    throw new CvPdfImportException("Dữ liệu CV ẩn bên trong file PDF bị hỏng hoặc rỗng.");
                }
                log.info("[cv-pdf-import] Đọc thành công cv-data.json của Worklify ({} bytes)", json.length());
                return new EmbeddedCvJson(json, Source.WORKLIFY, CvPdfMarker.EMBEDDED_FILE_NAME);
            }

            // PDF của trình tạo CV khác: lấy file JSON hợp lệ đầu tiên (ưu tiên tên có "resume"/"cv")
            List<Map.Entry<String, PDComplexFileSpecification>> candidates = files.entrySet().stream()
                    .filter(e -> looksLikeJson(e.getKey(), e.getValue()))
                    .sorted((a, b) -> Integer.compare(rank(a.getKey()), rank(b.getKey())))
                    .toList();
            for (Map.Entry<String, PDComplexFileSpecification> entry : candidates) {
                String json = readJson(entry.getValue());
                if (json != null) {
                    log.info("[cv-pdf-import] Đọc JSON CV của trình tạo khác: {} ({} bytes)", entry.getKey(), json.length());
                    return new EmbeddedCvJson(json, Source.EXTERNAL, entry.getKey());
                }
            }
            throw new CvPdfImportException(
                    "File PDF này không chứa dữ liệu CV ẩn (JSON). Nếu đây là CV thông thường, hãy mở trình tạo CV "
                            + "và dùng nút \"Nhập từ CV có sẵn\" để hệ thống đọc nội dung.");
        } catch (CvPdfImportException e) {
            throw e;
        } catch (IOException e) {
            throw new CvPdfImportException("Không thể đọc file PDF, file có thể bị hỏng.", e);
        }
    }

    private static boolean isWorklifyPdf(PDDocument doc) {
        PDDocumentInformation info = doc.getDocumentInformation();
        String keywords = info != null ? info.getKeywords() : null;
        return keywords != null && keywords.contains(CvPdfMarker.CV_MARKER);
    }

    private static Map<String, PDComplexFileSpecification> embeddedFiles(PDDocument doc) throws IOException {
        Map<String, PDComplexFileSpecification> result = new LinkedHashMap<>();
        PDDocumentNameDictionary names = doc.getDocumentCatalog().getNames();
        if (names != null && names.getEmbeddedFiles() != null) {
            collect(names.getEmbeddedFiles(), result, 0);
        }
        return result;
    }

    /** Cây tên (name tree) có thể chia thành nhiều nhánh con (kids), nhất là khi PDF nhúng nhiều file. */
    private static void collect(PDNameTreeNode<PDComplexFileSpecification> node,
                                Map<String, PDComplexFileSpecification> out, int depth) throws IOException {
        if (node == null || depth > 10) {
            return;
        }
        Map<String, PDComplexFileSpecification> names = node.getNames();
        if (names != null) {
            out.putAll(names);
        }
        List<PDNameTreeNode<PDComplexFileSpecification>> kids = node.getKids();
        if (kids != null) {
            for (PDNameTreeNode<PDComplexFileSpecification> kid : kids) {
                collect(kid, out, depth + 1);
            }
        }
    }

    private static boolean looksLikeJson(String name, PDComplexFileSpecification spec) {
        if (name != null && name.toLowerCase(Locale.ROOT).endsWith(".json")) {
            return true;
        }
        PDEmbeddedFile file = spec.getEmbeddedFile();
        String subtype = file != null ? file.getSubtype() : null;
        return subtype != null && subtype.toLowerCase(Locale.ROOT).contains("json");
    }

    private static int rank(String name) {
        String lower = name == null ? "" : name.toLowerCase(Locale.ROOT);
        return lower.contains("resume") || lower.contains("cv") ? 0 : 1;
    }

    /** Đọc file nhúng; trả null nếu rỗng, quá lớn hoặc không phải object JSON hợp lệ. */
    private String readJson(PDComplexFileSpecification spec) throws IOException {
        PDEmbeddedFile embedded = spec.getEmbeddedFile();
        if (embedded == null) {
            return null;
        }
        try (InputStream is = embedded.createInputStream()) {
            byte[] bytes = is.readNBytes(MAX_JSON_BYTES + 1);
            if (bytes.length == 0 || bytes.length > MAX_JSON_BYTES) {
                log.warn("[cv-pdf-import] Bỏ qua file nhúng {} ({} bytes)", spec.getFilename(), bytes.length);
                return null;
            }
            String json = new String(bytes, StandardCharsets.UTF_8);
            JsonNode node = objectMapper.readTree(json);
            return node != null && node.isObject() ? json : null;
        } catch (com.fasterxml.jackson.core.JsonProcessingException e) {
            log.warn("[cv-pdf-import] File nhúng {} không phải JSON hợp lệ", spec.getFilename());
            return null;
        }
    }
}
