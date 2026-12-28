package com.worklify.infrastructure.pdf;

import com.worklify.application.candidate.port.CvPreviewPort;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.rendering.ImageType;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;

/**
 * Vẽ trang bằng PDFBox và nhớ kết quả trong bộ nhớ theo mã băm của file, nên CV đổi nội dung là có ảnh mới, không
 * phải lưu hay xoá file ảnh. File có thể do người dùng tải lên: ảnh ra luôn nằm trong khung cố định, mỗi lúc chỉ vẽ 2 file.
 */
@Component
public class PdfBoxCvPreviewAdapter implements CvPreviewPort {

    private static final Logger log = LoggerFactory.getLogger(PdfBoxCvPreviewAdapter.class);
    static final int MAX_WIDTH = 640;
    static final int MAX_HEIGHT = 906; // tỉ lệ A4
    /** Ảnh để đọc lớn gấp đôi ảnh xem trước. */
    static final int PAGE_SCALE = 2;
    private static final int MAX_THUMBNAILS = 200;
    private static final int MAX_PAGES = 60;

    private final Semaphore slots = new Semaphore(2);
    private final Map<String, Page> thumbnails = cacheOf(MAX_THUMBNAILS);
    private final Map<String, Page> pages = cacheOf(MAX_PAGES);

    private static Map<String, Page> cacheOf(int max) {
        return new LinkedHashMap<>(64, 0.75f, true) {
            @Override
            protected boolean removeEldestEntry(Map.Entry<String, Page> eldest) {
                return size() > max;
            }
        };
    }

    @Override
    public Optional<byte[]> renderFirstPage(byte[] pdf) {
        return render(pdf, 1, 1, thumbnails).map(Page::image);
    }

    @Override
    public Optional<Page> renderPage(byte[] pdf, int page) {
        return page < 1 ? Optional.empty() : render(pdf, page, PAGE_SCALE, pages);
    }

    private Optional<Page> render(byte[] pdf, int page, int scale, Map<String, Page> cache) {
        String key = sha256(pdf) + ':' + page;
        synchronized (cache) {
            Page known = cache.get(key);
            if (known != null) return Optional.of(known);
        }
        try {
            if (!slots.tryAcquire(15, TimeUnit.SECONDS)) return Optional.empty();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return Optional.empty();
        }
        try {
            Page image = draw(pdf, page, scale);
            if (image == null) return Optional.empty();
            synchronized (cache) {
                cache.put(key, image);
            }
            return Optional.of(image);
        } catch (IOException | RuntimeException e) {
            log.warn("Không vẽ được ảnh xem trước CV: {}", e.toString());
            return Optional.empty();
        } finally {
            slots.release();
        }
    }

    /** @return null khi file không có trang này */
    private static Page draw(byte[] pdf, int page, int scale) throws IOException {
        try (PDDocument doc = Loader.loadPDF(pdf)) {
            if (page > doc.getNumberOfPages()) return null;
            PDRectangle box = doc.getPage(page - 1).getCropBox();
            int rotation = doc.getPage(page - 1).getRotation();
            boolean sideways = rotation == 90 || rotation == 270;
            float width = sideways ? box.getHeight() : box.getWidth();
            float height = sideways ? box.getWidth() : box.getHeight();
            if (!(width >= 1) || !(height >= 1)) throw new IOException("Khổ giấy không hợp lệ");
            PDFRenderer renderer = new PDFRenderer(doc);
            renderer.setSubsamplingAllowed(true); // ảnh lớn trong file được đọc thu nhỏ
            BufferedImage image = renderer.renderImage(page - 1,
                    scale * Math.min(MAX_WIDTH / width, MAX_HEIGHT / height), ImageType.RGB);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            if (!ImageIO.write(image, "jpg", out)) throw new IOException("Không ghi được ảnh JPEG");
            return new Page(out.toByteArray(), doc.getNumberOfPages());
        }
    }

    private static String sha256(byte[] bytes) {
        try {
            return java.util.HexFormat.of().formatHex(java.security.MessageDigest.getInstance("SHA-256").digest(bytes));
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
