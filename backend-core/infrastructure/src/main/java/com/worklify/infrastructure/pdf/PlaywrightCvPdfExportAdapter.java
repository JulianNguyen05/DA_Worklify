package com.worklify.infrastructure.pdf;

import com.microsoft.playwright.*;
import com.microsoft.playwright.options.Margin;
import com.microsoft.playwright.options.WaitUntilState;
import com.worklify.application.candidate.CvPdfMarker;
import com.worklify.application.candidate.port.CvPdfExportPort;
import com.worklify.application.common.exception.CvPdfExportException;
import jakarta.annotation.PostConstruct;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.cos.COSArray;
import org.apache.pdfbox.cos.COSName;
import org.apache.pdfbox.pdmodel.*;
import org.apache.pdfbox.pdmodel.common.filespecification.PDComplexFileSpecification;
import org.apache.pdfbox.pdmodel.common.filespecification.PDEmbeddedFile;
import org.apache.pdfbox.pdmodel.common.PDNameTreeNode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.beans.factory.DisposableBean;
import org.springframework.stereotype.Component;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.URI;
import java.net.URISyntaxException;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.*;

@Component
public class PlaywrightCvPdfExportAdapter implements CvPdfExportPort, DisposableBean {

    private static final Logger log = LoggerFactory.getLogger(PlaywrightCvPdfExportAdapter.class);

    @Value("${worklify.cv-export.print-base-url}")
    private String printBaseUrl; // vd: http://localhost:5173/cv-print

    @Value("${worklify.cv-export.render-timeout-ms:15000}")
    private long renderTimeoutMs;

    // Nguồn ngoài trang in được phép tải khi render (font Google, ảnh đại diện từ backend), cách nhau dấu phẩy
    @Value("${worklify.cv-export.allowed-origins:}")
    private String extraAllowedOrigins;

    // Mỗi thread trong pool giữ Playwright/Browser riêng — bắt buộc vì API không
    // thread-safe qua nhiều thread. Tái dùng xuyên suốt, không launch Chromium mới
    // mỗi request (rất tốn, ~vài trăm ms - vài giây).
    private final ThreadLocal<BrowserHolder> browserHolder = ThreadLocal.withInitial(BrowserHolder::new);

    private final ExecutorService renderExecutor = Executors.newFixedThreadPool(2, r -> {
        Thread t = new Thread(r, "cv-pdf-export");
        t.setDaemon(true);
        return t;
    });

    @Override
    public byte[] exportDigitalPdf(String rawTextJson) {
        Future<byte[]> future = renderExecutor.submit(() -> renderAndEmbed(rawTextJson));
        try {
            return future.get(renderTimeoutMs, TimeUnit.MILLISECONDS);
        } catch (TimeoutException e) {
            // Huỷ để luồng render không tiếp tục chạy vô ích (pool chỉ có 2 luồng)
            future.cancel(true);
            throw new CvPdfExportException("Render PDF quá " + renderTimeoutMs + "ms", e);
        } catch (Exception e) {
            throw new CvPdfExportException("Không thể sinh PDF số", e);
        }
    }

    private byte[] renderAndEmbed(String rawTextJson) throws Exception {
        log.info("[cv-pdf] Bước 1: lấy/khởi tạo Browser...");
        BrowserHolder holder = browserHolder.get();
        if (!holder.browser().isConnected()) {
            // Chromium của luồng này đã chết (crash, bị kill): khởi tạo lại thay vì lỗi mãi
            log.warn("[cv-pdf] Chromium mất kết nối trên {}, khởi tạo lại", Thread.currentThread().getName());
            resetBrowser(holder);
            holder = browserHolder.get();
        }
        Browser browser = holder.browser();
        log.info("[cv-pdf] Bước 1 xong. Bước 2: mở context + navigate...");

        try (BrowserContext context = browser.newContext()) {
            // Mọi thao tác (kể cả page.pdf) không chờ lâu hơn hạn render tổng
            context.setDefaultTimeout(renderTimeoutMs);
            // Chromium này chạy trong mạng nội bộ (thấy backend-ml, Mailpit, Ollama...) và render nội dung CV do
            // người dùng nhập: chỉ cho tải tài nguyên từ trang in và các nguồn được phép, chặn mọi request khác (SSRF).
            Set<String> allowed = allowedOrigins();
            context.route("**/*", route -> {
                if (isAllowedRequest(route.request().url(), allowed)) {
                    route.resume();
                } else {
                    log.warn("[cv-pdf] Chặn request ngoài danh sách cho phép: {}", route.request().url());
                    route.abort();
                }
            });
            Page page = context.newPage();
            page.navigate(printBaseUrl, new Page.NavigateOptions()
                    .setWaitUntil(WaitUntilState.LOAD)
                    .setTimeout(10000)); // timeout riêng cho bước này — nếu treo, ném lỗi rõ ràng thay vì im lặng
            log.info("[cv-pdf] Bước 2 xong. Bước 3: bơm cvData...");

            // Trang /cv-print được tải theo kiểu lazy (tách mã theo trang ở frontend), nên mã của nó có thể
            // tới SAU sự kiện load: chờ hàm nhận dữ liệu xuất hiện rồi mới gọi, tránh lỗi "is not a function".
            page.waitForFunction("typeof window.__WORKLIFY_SET_CV_DATA__ === 'function'",
                    null, new Page.WaitForFunctionOptions().setTimeout(10000));
            page.evaluate("(json) => window.__WORKLIFY_SET_CV_DATA__(JSON.parse(json))", rawTextJson);
            log.info("[cv-pdf] Bước 3 xong. Bước 4: chờ CV_READY...");

            page.waitForFunction("window.__WORKLIFY_CV_READY__ === true",
                    null, new Page.WaitForFunctionOptions().setTimeout(10000));
            log.info("[cv-pdf] Bước 4 xong. Chụp PDF...");

            byte[] rawPdf = page.pdf(new Page.PdfOptions()
                    .setFormat("A4")
                    .setPrintBackground(true)
                    .setMargin(new Margin().setTop("0").setBottom("0").setLeft("0").setRight("0")));

            log.info("[cv-pdf] Chụp xong, {} bytes. Nhúng JSON...", rawPdf.length);
            return embedCvJson(rawPdf, rawTextJson);
        } catch (com.microsoft.playwright.PlaywrightException e) {
            // Lỗi phía trình duyệt (vd. Chromium bị kill, TargetClosedError): bỏ Chromium hiện tại, lần sau
            // luồng này khởi tạo cái mới. Không dựa vào isConnected() vì Playwright có thể chưa kịp nhận ra.
            resetBrowser(holder);
            throw e;
        }
    }

    private Set<String> allowedOrigins() {
        Set<String> origins = new HashSet<>();
        String printOrigin = originOf(printBaseUrl);
        if (printOrigin != null) {
            origins.add(printOrigin);
        }
        for (String o : extraAllowedOrigins.split(",")) {
            String origin = originOf(o.trim());
            if (origin != null) {
                origins.add(origin);
            }
        }
        return origins;
    }

    /** Request được phép khi là data:/blob: (ảnh, font nhúng) hoặc cùng origin với một nguồn trong danh sách. */
    static boolean isAllowedRequest(String url, Set<String> allowedOrigins) {
        if (url == null) {
            return false;
        }
        String lower = url.toLowerCase(Locale.ROOT);
        if (lower.startsWith("data:") || lower.startsWith("blob:") || lower.startsWith("about:")) {
            return true;
        }
        String origin = originOf(url);
        return origin != null && allowedOrigins.contains(origin);
    }

    /** scheme://host:port (cổng mặc định được ghi rõ) hoặc null nếu không phải URL http(s) hợp lệ. */
    static String originOf(String url) {
        if (url == null || url.isBlank()) {
            return null;
        }
        try {
            URI uri = new URI(url);
            String scheme = uri.getScheme() == null ? null : uri.getScheme().toLowerCase(Locale.ROOT);
            if (!"http".equals(scheme) && !"https".equals(scheme) || uri.getHost() == null) {
                return null;
            }
            int port = uri.getPort() != -1 ? uri.getPort() : ("https".equals(scheme) ? 443 : 80);
            return scheme + "://" + uri.getHost().toLowerCase(Locale.ROOT) + ":" + port;
        } catch (URISyntaxException e) {
            return null;
        }
    }

    private void resetBrowser(BrowserHolder holder) {
        browserHolder.remove();
        try {
            holder.close();
        } catch (Exception closeError) {
            log.debug("[cv-pdf] Đóng Chromium cũ lỗi: {}", closeError.getMessage());
        }
    }
    /** Nhúng JSON gốc làm embedded file chuẩn PDF (kiểu Factur-X) + marker ở metadata. */
    private byte[] embedCvJson(byte[] rawPdf, String rawTextJson) throws IOException {
        try (PDDocument doc = Loader.loadPDF(rawPdf)) {
            PDDocumentInformation info = doc.getDocumentInformation();
            info.setKeywords(CvPdfMarker.CV_MARKER); // check nhanh không cần mở embedded file
            info.setCustomMetadataValue("WorklifySchemaVersion", "1");

            byte[] jsonBytes = rawTextJson.getBytes(StandardCharsets.UTF_8);
            PDEmbeddedFile embedded = new PDEmbeddedFile(doc, new ByteArrayInputStream(jsonBytes));
            embedded.setSubtype("application/json");
            embedded.setSize(jsonBytes.length);

            PDComplexFileSpecification fs = new PDComplexFileSpecification();
            fs.setFile(CvPdfMarker.EMBEDDED_FILE_NAME);
            fs.setEmbeddedFile(embedded);
            fs.setFileDescription("Dữ liệu CV gốc (JSON) để khôi phục vào CV Builder");

            PDEmbeddedFilesNameTreeNode efTree = new PDEmbeddedFilesNameTreeNode();
            efTree.setNames(Map.of(CvPdfMarker.EMBEDDED_FILE_NAME, fs));

            PDDocumentCatalog catalog = doc.getDocumentCatalog();
            PDDocumentNameDictionary namesDict = catalog.getNames();
            if (namesDict == null) {
                // PDF Playwright tạo ra chưa có /Names dictionary — phải tự khởi tạo
                // trước khi gắn embedded files vào, nếu không NPE đúng như log.
                namesDict = new PDDocumentNameDictionary(catalog);
                catalog.setNames(namesDict);
            }
            namesDict.setEmbeddedFiles(efTree);

            // AFRelationship=Data ở /AF của catalog (chuẩn PDF/A-3) — đánh dấu rõ đây
            // là dữ liệu đi kèm, không phải tệp đính kèm rác.
            COSArray afArray = new COSArray();
            afArray.add(fs.getCOSObject());
            doc.getDocumentCatalog().getCOSObject().setItem(COSName.getPDFName("AF"), afArray);

            ByteArrayOutputStream out = new ByteArrayOutputStream();
            doc.save(out);
            return out.toByteArray();
        }
    }

    private static class BrowserHolder {
        private final Playwright playwright;
        private final Browser browser;
        BrowserHolder() {
            this.playwright = Playwright.create();
            this.browser = playwright.chromium().launch(new BrowserType.LaunchOptions().setHeadless(true));
        }
        Browser browser() { return browser; }
        void close() {
            try { browser.close(); } finally { playwright.close(); }
        }
    }

    @Override
    public void destroy() {
        renderExecutor.shutdown();
        // Không có hook chuẩn để đóng Browser trên từng thread của ThreadLocal khi
        // shutdown — chấp nhận để JVM dọn (thread daemon), phù hợp quy mô đồ án.
    }

    @PostConstruct
    public void warmUp() {
        // Chạy trước trên cả 2 thread của pool để trả chi phí cold-start Chromium
        // (thấy trong log là ~12s/lần) ngay lúc app khởi động, không phải để
        // request lưu CV đầu tiên của người dùng phải gánh chịu.
        for (int i = 0; i < 2; i++) {
            renderExecutor.submit(() -> {
                try {
                    browserHolder.get().browser();
                    log.info("[cv-pdf] Warm-up Chromium xong trên thread {}", Thread.currentThread().getName());
                } catch (Exception e) {
                    log.warn("[cv-pdf] Warm-up Chromium thất bại: {}", e.getMessage());
                }
            });
        }
    }
}