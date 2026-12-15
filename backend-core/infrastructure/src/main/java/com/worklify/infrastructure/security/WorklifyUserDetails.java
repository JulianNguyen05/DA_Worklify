package com.worklify.infrastructure.security;

import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.userdetails.User;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.Date;

/**
 * UserDetails kèm thời điểm đổi mật khẩu gần nhất: token cấp trước mốc này bị coi là hết hiệu lực
 * (đổi/đặt lại mật khẩu sẽ đăng xuất mọi phiên cũ).
 */
public class WorklifyUserDetails extends User {

    private final LocalDateTime passwordChangedAt;

    public WorklifyUserDetails(String username, String password, boolean accountNonLocked,
                               Collection<? extends GrantedAuthority> authorities, LocalDateTime passwordChangedAt) {
        super(username, password, true, true, true, accountNonLocked, authorities);
        this.passwordChangedAt = passwordChangedAt;
    }

    /** iat của JWT chỉ chính xác tới giây nên so với mốc đổi mật khẩu đã cắt về giây. */
    public boolean issuedBeforePasswordChange(Date issuedAt) {
        if (passwordChangedAt == null || issuedAt == null) return false;
        Date changed = Date.from(passwordChangedAt.truncatedTo(ChronoUnit.SECONDS)
                .atZone(ZoneId.systemDefault()).toInstant());
        return issuedAt.before(changed);
    }
}
