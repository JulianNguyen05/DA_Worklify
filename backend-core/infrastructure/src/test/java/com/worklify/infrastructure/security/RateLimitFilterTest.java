package com.worklify.infrastructure.security;

import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import java.util.concurrent.atomic.AtomicLong;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

class RateLimitFilterTest {

    private final AtomicLong now = new AtomicLong(1_000_000L);

    private MockHttpServletResponse hit(RateLimitFilter filter, String method, String path, String ip, FilterChain chain)
            throws Exception {
        MockHttpServletRequest req = new MockHttpServletRequest(method, path);
        req.setRemoteAddr(ip);
        MockHttpServletResponse res = new MockHttpServletResponse();
        filter.doFilter(req, res, chain);
        return res;
    }

    @Test
    void forgotPasswordAllowsFivePerIpThen429WithRetryAfter() throws Exception {
        RateLimitFilter filter = new RateLimitFilter(true, now::get);
        FilterChain chain = mock(FilterChain.class);
        for (int i = 0; i < 5; i++) {
            assertThat(hit(filter, "POST", "/api/v1/auth/forgot-password", "1.1.1.1", chain).getStatus()).isEqualTo(200);
        }
        MockHttpServletResponse blocked = hit(filter, "POST", "/api/v1/auth/forgot-password", "1.1.1.1", chain);
        assertThat(blocked.getStatus()).isEqualTo(429);
        assertThat(blocked.getHeader("Retry-After")).isEqualTo("900");
        assertThat(blocked.getContentAsString()).contains("\"code\":429");
        verify(chain, times(5)).doFilter(any(), any());

        // IP khác không bị ảnh hưởng; hết cửa sổ 15 phút thì được gửi lại
        assertThat(hit(filter, "POST", "/api/v1/auth/forgot-password", "2.2.2.2", chain).getStatus()).isEqualTo(200);
        now.addAndGet(15 * 60 * 1000L);
        assertThat(hit(filter, "POST", "/api/v1/auth/forgot-password", "1.1.1.1", chain).getStatus()).isEqualTo(200);
    }

    @Test
    void percentEncodedOrTrailingSlashPathIsCountedAsTheSameRoute() throws Exception {
        RateLimitFilter filter = new RateLimitFilter(true, now::get);
        FilterChain chain = mock(FilterChain.class);
        // Spring MVC giải mã "%64" → "d" khi chọn handler, nên các biến thể này đều vào cùng endpoint quên mật khẩu
        hit(filter, "POST", "/api/v1/auth/forgot-passwor%64", "1.1.1.1", chain);
        hit(filter, "POST", "/api/v1/auth/%66orgot-password", "1.1.1.1", chain);
        hit(filter, "POST", "/api/v1/auth/forgot-password/", "1.1.1.1", chain);
        hit(filter, "POST", "/api/v1/auth/forgot-password;x=1", "1.1.1.1", chain);
        hit(filter, "POST", "/api/v1/auth/forgot-password", "1.1.1.1", chain);
        assertThat(hit(filter, "POST", "/api/v1/auth/forgot-passwor%64", "1.1.1.1", chain).getStatus()).isEqualTo(429);
    }

    @Test
    void cvExtractIsLimitedPerIpWhateverTheUserId() throws Exception {
        RateLimitFilter filter = new RateLimitFilter(true, now::get);
        FilterChain chain = mock(FilterChain.class);
        for (int i = 0; i < 10; i++) {
            assertThat(hit(filter, "POST", "/api/v1/candidates/" + i + "/cvs/extract", "1.1.1.1", chain).getStatus())
                    .isEqualTo(200);
        }
        assertThat(hit(filter, "POST", "/api/v1/candidates/3/cvs/extract", "1.1.1.1", chain).getStatus()).isEqualTo(429);
        assertThat(hit(filter, "POST", "/api/v1/candidates/3/cvs/import-digital-pdf", "1.1.1.1", chain).getStatus())
                .isEqualTo(200);
    }

    @Test
    void otherRoutesMethodsAndDisabledFilterPassThrough() throws Exception {
        RateLimitFilter filter = new RateLimitFilter(true, now::get);
        FilterChain chain = mock(FilterChain.class);
        for (int i = 0; i < 50; i++) {
            hit(filter, "GET", "/api/v1/jobs/search", "1.1.1.1", chain);
            hit(filter, "OPTIONS", "/api/v1/auth/forgot-password", "1.1.1.1", chain);
        }
        verify(chain, times(100)).doFilter(any(), any());

        RateLimitFilter off = new RateLimitFilter(false, now::get);
        for (int i = 0; i < 20; i++) {
            assertThat(hit(off, "POST", "/api/v1/auth/forgot-password", "1.1.1.1", chain).getStatus()).isEqualTo(200);
        }
    }
}
