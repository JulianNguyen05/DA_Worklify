package com.worklify.application.common.util;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;

/**
 * Dấu vân tay của nội dung admin đang xem. Trang duyệt gửi lại giá trị này; nếu nhà tuyển dụng vừa sửa thì giá trị
 * khác đi và thao tác bị từ chối, tránh duyệt nội dung chưa ai đọc.
 */
public final class ContentVersion {

    private ContentVersion() {
    }

    public static String of(Object... fields) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            for (Object field : fields) {
                // Ghi kèm độ dài để ("ab", "c") khác ("a", "bc") và null khác chuỗi rỗng
                byte[] bytes = field == null ? new byte[0] : field.toString().getBytes(StandardCharsets.UTF_8);
                digest.update(((field == null ? -1 : bytes.length) + ":").getBytes(StandardCharsets.UTF_8));
                digest.update(bytes);
            }
            return HexFormat.of().formatHex(digest.digest(), 0, 16);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
