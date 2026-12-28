package com.worklify.api.controller.file;

import com.worklify.application.candidate.port.CvPreviewPort;
import com.worklify.application.common.exception.ResourceNotFoundException;
import com.worklify.application.common.port.FileStoragePort;
import com.worklify.domain.candidate.model.CvDocument;
import com.worklify.domain.candidate.repository.CvDocumentRepository;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.MediaType;
import org.springframework.http.MediaTypeFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;

/**
 * File của CV (PDF, ảnh xem trước) chứa thông tin cá nhân nên không phục vụ công khai qua /uploads
 * (SecurityConfig chặn các thư mục đó); đọc qua đây sau khi kiểm tra quyền xem CV.
 */
@RestController
@RequestMapping("/api/v1/files")
@RequiredArgsConstructor
@Tag(name = "10. Tệp CV", description = "Đọc file CV có kiểm tra quyền")
public class FileController {

    private final CvDocumentRepository cvDocumentRepository;
    private final FileStoragePort fileStorage;
    private final CvPreviewPort cvPreview;

    @GetMapping("/cv/{cvId}")
    @PreAuthorize("hasRole('ADMIN') or @accessControl.canViewCv(#cvId, authentication.name)")
    @Operation(summary = "Đọc file PDF của CV (chủ CV, NTD có đơn ứng tuyển dùng CV này, admin)")
    public ResponseEntity<byte[]> getCvFile(@PathVariable("cvId") Long cvId) {
        CvDocument cv = findCv(cvId);
        // CV tải lên có filePath; CV tạo trên Worklify chỉ có digitalPdfPath (PDF sinh lúc lưu)
        String path = firstNonBlank(cv.getFilePath(), cv.getDigitalPdfPath());
        if (path == null) {
            throw new ResourceNotFoundException("CV này chưa có file PDF.");
        }
        String fileName = cv.getFileName() == null || cv.getFileName().isBlank() ? "CV.pdf" : cv.getFileName();
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .cacheControl(CacheControl.noStore())
                .header("Content-Disposition",
                        ContentDisposition.inline().filename(fileName, StandardCharsets.UTF_8).build().toString())
                .body(fileStorage.readFile(relative(path)));
    }

    @GetMapping("/cv/{cvId}/thumbnail")
    @PreAuthorize("hasRole('ADMIN') or @accessControl.canViewCv(#cvId, authentication.name)")
    @Operation(summary = "Ảnh xem trước của CV; chưa có ảnh thì vẽ từ trang đầu file PDF")
    public ResponseEntity<byte[]> getCvThumbnail(@PathVariable("cvId") Long cvId) {
        CvDocument cv = findCv(cvId);
        String path = firstNonBlank(cv.getThumbnailPath());
        if (path == null) {
            String pdf = firstNonBlank(cv.getFilePath(), cv.getDigitalPdfPath());
            byte[] image = pdf == null ? null
                    : cvPreview.renderFirstPage(fileStorage.readFile(relative(pdf))).orElse(null);
            if (image == null) {
                throw new ResourceNotFoundException("CV này chưa có ảnh xem trước.");
            }
            return ResponseEntity.ok().contentType(MediaType.IMAGE_JPEG).cacheControl(CacheControl.noStore()).body(image);
        }
        MediaType type = MediaTypeFactory.getMediaType(path).orElse(MediaType.IMAGE_JPEG);
        return ResponseEntity.ok()
                .contentType(type)
                .cacheControl(CacheControl.noStore())
                .body(fileStorage.readFile(relative(path)));
    }

    @GetMapping("/cv/{cvId}/pages/{page}")
    @PreAuthorize("hasRole('ADMIN') or @accessControl.canViewCv(#cvId, authentication.name)")
    @Operation(summary = "Một trang của CV dạng ảnh (tính từ 1); header X-Total-Pages là tổng số trang")
    public ResponseEntity<byte[]> getCvPage(@PathVariable("cvId") Long cvId, @PathVariable("page") int page) {
        CvDocument cv = findCv(cvId);
        String pdf = firstNonBlank(cv.getFilePath(), cv.getDigitalPdfPath());
        CvPreviewPort.Page image = pdf == null ? null
                : cvPreview.renderPage(fileStorage.readFile(relative(pdf)), page).orElse(null);
        if (image == null) {
            throw new ResourceNotFoundException("Chưa xem được trang này của CV.");
        }
        return ResponseEntity.ok()
                .contentType(MediaType.IMAGE_JPEG)
                .cacheControl(CacheControl.noStore())
                .header("X-Total-Pages", String.valueOf(image.totalPages()))
                .body(image.image());
    }

    private CvDocument findCv(Long cvId) {
        return cvDocumentRepository.findById(cvId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy CV."));
    }

    private static String firstNonBlank(String... values) {
        for (String v : values) {
            if (v != null && !v.isBlank()) {
                return v;
            }
        }
        return null;
    }

    /** Đường dẫn lưu trong DB có dạng "/uploads/cv/27/x.pdf"; kho lưu trữ nhận đường dẫn tương đối "cv/27/x.pdf". */
    private static String relative(String path) {
        String p = path.replaceFirst("^/?uploads/", "");
        return p.startsWith("/") ? p.substring(1) : p;
    }
}
