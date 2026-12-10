package com.worklify.application.common.upload;

import com.worklify.application.common.port.FileStoragePort;
import lombok.extern.slf4j.Slf4j;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.util.Arrays;
import java.util.UUID;

/**
 * Kiểm tra và đặt tên file người dùng tải lên. File ở /uploads được phục vụ công khai từ origin của backend,
 * nên không tin đuôi file hay Content-Type do trình duyệt gửi: xác định loại bằng các byte đầu file và
 * tự đặt tên (UUID + đuôi đúng loại), để không thể tải lên .html/.svg chứa script dưới vỏ "ảnh".
 */
@Slf4j
public final class UploadedFiles {

    private UploadedFiles() {
    }

    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n'};
    private static final byte[] JPEG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF};
    private static final byte[] GIF = {'G', 'I', 'F', '8'};
    private static final byte[] RIFF = {'R', 'I', 'F', 'F'};
    private static final byte[] WEBP = {'W', 'E', 'B', 'P'};

    /** Đuôi file ("png", "jpg", "gif", "webp") theo nội dung; không phải ảnh thì ném IllegalArgumentException (→ 400). */
    public static String requireImage(MultipartFile file) {
        byte[] head = readHead(file, 12);
        if (startsWith(head, PNG, 0)) return "png";
        if (startsWith(head, JPEG, 0)) return "jpg";
        if (startsWith(head, GIF, 0)) return "gif";
        if (startsWith(head, RIFF, 0) && startsWith(head, WEBP, 8)) return "webp";
        throw new IllegalArgumentException("Chỉ nhận ảnh PNG, JPEG, GIF hoặc WebP.");
    }

    /** Tên file ngẫu nhiên với đuôi cho trước, vd. "3f2a...c1.png". */
    public static String randomName(String extension) {
        return UUID.randomUUID() + "." + extension;
    }

    /**
     * Xoá file cũ (đường dẫn dạng "/uploads/...") sau khi transaction commit, để không mất file đang được
     * DB trỏ tới nếu ghi bị rollback. Lỗi xoá chỉ ghi log.
     */
    public static void deleteAfterCommit(FileStoragePort storage, String... uploadPaths) {
        String[] relative = Arrays.stream(uploadPaths)
                .filter(p -> p != null && p.startsWith("/uploads/"))
                .map(p -> p.substring("/uploads/".length()))
                .toArray(String[]::new);
        if (relative.length == 0) {
            return;
        }
        Runnable task = () -> {
            for (String path : relative) {
                try {
                    storage.deleteFile(path);
                } catch (RuntimeException e) {
                    log.warn("Không xoá được file {}: {}", path, e.getMessage());
                }
            }
        };
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    task.run();
                }
            });
        } else {
            task.run();
        }
    }

    private static byte[] readHead(MultipartFile file, int n) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Vui lòng chọn file.");
        }
        try (InputStream in = file.getInputStream()) {
            return in.readNBytes(n);
        } catch (IOException e) {
            throw new IllegalArgumentException("Không đọc được file tải lên.");
        }
    }

    private static boolean startsWith(byte[] data, byte[] prefix, int offset) {
        if (data.length < offset + prefix.length) {
            return false;
        }
        for (int i = 0; i < prefix.length; i++) {
            if (data[offset + i] != prefix[i]) {
                return false;
            }
        }
        return true;
    }
}
