package com.worklify.infrastructure.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Duration;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.LongSupplier;
import org.springframework.util.AntPathMatcher;
import org.springframework.web.util.UrlPathHelper;

/**
 * Giới hạn số request theo IP cho các endpoint dễ bị lạm dụng (đăng nhập, quên mật khẩu, đăng ký, tạo đơn thanh toán, chatbot).
 * Cửa sổ trượt trong bộ nhớ, đủ cho một bản backend. Vượt giới hạn → 429 + Retry-After.
 * IP lấy từ getRemoteAddr(): sau reverse proxy cần bật server.forward-headers-strategy để có IP thật.
 * Giới hạn đủ rộng để script seed-demo-data (11 tài khoản: đăng ký + đăng nhập) chạy được.
 */
public class RateLimitFilter extends OncePerRequestFilter {

    record Rule(String method, String path, int limit, Duration window) {}

    static final List<Rule> RULES = List.of(
            new Rule("POST", "/api/v1/auth/login", 30, Duration.ofMinutes(5)),
            new Rule("POST", "/api/v1/auth/login/mfa", 20, Duration.ofMinutes(5)),
            new Rule("POST", "/api/v1/auth/forgot-password", 5, Duration.ofMinutes(15)),
            new Rule("POST", "/api/v1/auth/reset-password", 10, Duration.ofMinutes(15)),
            new Rule("POST", "/api/v1/auth/register", 30, Duration.ofHours(1)),
            new Rule("POST", "/api/v1/subscriptions/checkout", 20, Duration.ofMinutes(10)),
            // Mỗi câu hỏi chatbot chạy LLM bằng CPU 25-60 giây; hạn mức theo tháng tính riêng ở PlanGuard
            new Rule("POST", "/api/v1/chat/messages", 20, Duration.ofMinutes(5)),
            // Đọc CV từ file chạy OCR và có thể cả LLM trên CPU (tới vài chục giây mỗi file)
            new Rule("POST", "/api/v1/candidates/*/cvs/extract", 10, Duration.ofMinutes(10)),
            new Rule("POST", "/api/v1/jobs/import-jd", 20, Duration.ofMinutes(10)),
            // Mỗi lượt chấm tới 100 tin bằng CPU
            new Rule("GET", "/api/v1/matching/me/skill-map", 30, Duration.ofMinutes(5)),
            // Tin đã chấm được nhớ lại (JobScoreCache) nên lật trang thoải mái vẫn nhẹ
            new Rule("GET", "/api/v1/matching/me/job-scores", 120, Duration.ofMinutes(5)),
            new Rule("GET", "/api/v1/matching/me/ranked-jobs", 60, Duration.ofMinutes(5)));

    private static final AntPathMatcher PATTERNS = new AntPathMatcher();
    // Đường dẫn đã giải mã %xx và bỏ ";..." như cách Spring MVC chọn handler, để "/auth/l%6Fgin" không lách được
    private static final UrlPathHelper PATHS = new UrlPathHelper();

    private static final int MAX_TRACKED = 20_000;

    private final Map<String, Deque<Long>> hits = new ConcurrentHashMap<>();
    private final boolean enabled;
    private final LongSupplier clock;

    public RateLimitFilter(boolean enabled) {
        this(enabled, System::currentTimeMillis);
    }

    RateLimitFilter(boolean enabled, LongSupplier clock) {
        this.enabled = enabled;
        this.clock = clock;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        Rule rule = enabled ? match(request) : null;
        if (rule != null) {
            long retryAfter = tryAcquire(rule, request.getRemoteAddr());
            if (retryAfter > 0) {
                response.setStatus(429);
                response.setHeader("Retry-After", String.valueOf(retryAfter));
                response.setContentType("application/json;charset=UTF-8");
                response.getWriter().write("{\"code\":429,\"message\":\"Bạn thao tác quá nhiều lần. Vui lòng thử lại sau "
                        + retryAfter + " giây.\",\"data\":null}");
                return;
            }
        }
        chain.doFilter(request, response);
    }

    private Rule match(HttpServletRequest request) {
        String path = normalizedPath(request);
        for (Rule r : RULES) {
            if (r.method().equalsIgnoreCase(request.getMethod()) && PATTERNS.match(r.path(), path)) return r;
        }
        return null;
    }

    static String normalizedPath(HttpServletRequest request) {
        String path = PATHS.getPathWithinApplication(request);
        while (path.length() > 1 && path.endsWith("/")) {
            path = path.substring(0, path.length() - 1);
        }
        return path;
    }

    /** @return 0 nếu được phép, ngược lại số giây phải chờ */
    long tryAcquire(Rule rule, String ip) {
        long now = clock.getAsLong();
        long windowMs = rule.window().toMillis();
        if (hits.size() > MAX_TRACKED) evictStale(now);
        Deque<Long> times = hits.computeIfAbsent(rule.path() + "|" + ip, k -> new ArrayDeque<>());
        synchronized (times) {
            while (!times.isEmpty() && times.peekFirst() <= now - windowMs) times.pollFirst();
            if (times.size() >= rule.limit()) {
                return Math.max(1, (times.peekFirst() + windowMs - now + 999) / 1000);
            }
            times.addLast(now);
            return 0;
        }
    }

    private void evictStale(long now) {
        long longest = RULES.stream().mapToLong(r -> r.window().toMillis()).max().orElse(0);
        hits.entrySet().removeIf(e -> {
            synchronized (e.getValue()) {
                Long last = e.getValue().peekLast();
                return last == null || last <= now - longest;
            }
        });
    }
}
