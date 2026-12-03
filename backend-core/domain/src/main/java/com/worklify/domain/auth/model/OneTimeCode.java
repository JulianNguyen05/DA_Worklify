package com.worklify.domain.auth.model;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

/**
 * Mã dùng một lần gắn với một người dùng: link đặt lại mật khẩu hoặc mã đăng nhập 2 lớp.
 * Chỉ giữ giá trị băm (SHA-256) của mã, nên lộ database cũng không dùng lại được mã.
 * <ul>
 *   <li>tokenHash: băm của chuỗi ngẫu nhiên dài gửi cho người dùng (link reset, hoặc mfaToken trả về khi đăng nhập).</li>
 *   <li>codeHash: băm của mã 6 số gửi qua email (chỉ LOGIN_MFA).</li>
 * </ul>
 */
@Getter
@Builder
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class OneTimeCode {

    /** Nhập sai mã quá số lần này thì mã bị huỷ, phải đăng nhập lại để nhận mã mới (chống dò mã 6 số). */
    public static final int MAX_FAILED_ATTEMPTS = 5;

    private Long id;
    private Long userId;
    private OneTimeCodePurpose purpose;
    private String tokenHash;
    private String codeHash;
    private LocalDateTime expiresAt;
    private LocalDateTime usedAt;
    private int failedAttempts;
    private LocalDateTime createdAt;

    public static OneTimeCode issue(Long userId, OneTimeCodePurpose purpose, String tokenHash, String codeHash,
                                    LocalDateTime now, long validMinutes) {
        if (userId == null || purpose == null || tokenHash == null) {
            throw new IllegalArgumentException("Thiếu thông tin để tạo mã dùng một lần.");
        }
        return OneTimeCode.builder()
                .userId(userId)
                .purpose(purpose)
                .tokenHash(tokenHash)
                .codeHash(codeHash)
                .createdAt(now)
                .expiresAt(now.plusMinutes(validMinutes))
                .failedAttempts(0)
                .build();
    }

    /** Còn dùng được: chưa dùng, chưa hết hạn, chưa nhập sai quá số lần cho phép. */
    public boolean isUsable(LocalDateTime now) {
        return usedAt == null && now.isBefore(expiresAt) && failedAttempts < MAX_FAILED_ATTEMPTS;
    }

    public void markUsed(LocalDateTime now) {
        if (usedAt != null) {
            throw new IllegalStateException("Mã này đã được sử dụng.");
        }
        this.usedAt = now;
    }

    /** Ghi nhận một lần nhập sai; trả về số lần còn được thử. */
    public int registerFailedAttempt() {
        this.failedAttempts++;
        return Math.max(0, MAX_FAILED_ATTEMPTS - failedAttempts);
    }
}
