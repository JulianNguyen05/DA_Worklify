package com.worklify.api.filter;

import org.junit.jupiter.api.Test;
import org.slf4j.MDC;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;

class RequestIdFilterTest {

    private final RequestIdFilter filter = new RequestIdFilter();

    @Test
    void taoMaMoi_ghiVaoLogVaHeader_roiXoaKhoiLuong() throws Exception {
        MockHttpServletResponse response = new MockHttpServletResponse();
        AtomicReference<String> duringRequest = new AtomicReference<>();

        filter.doFilter(new MockHttpServletRequest(), response,
                (req, res) -> duringRequest.set(MDC.get(RequestIdFilter.MDC_KEY)));

        assertThat(duringRequest.get()).matches("[0-9a-f]{8}");
        assertThat(response.getHeader(RequestIdFilter.HEADER)).isEqualTo(duringRequest.get());
        assertThat(MDC.get(RequestIdFilter.MDC_KEY)).isNull();
    }

    @Test
    void dungLaiMaHopLe_boMaChenDongLog() throws Exception {
        assertThat(idFor("proxy-12345678")).isEqualTo("proxy-12345678");
        assertThat(idFor("abc12345\nERROR gia mao")).matches("[0-9a-f]{8}");
        assertThat(idFor("a".repeat(65))).matches("[0-9a-f]{8}");
    }

    private String idFor(String header) throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader(RequestIdFilter.HEADER, header);
        MockHttpServletResponse response = new MockHttpServletResponse();
        filter.doFilter(request, response, (req, res) -> { });
        return response.getHeader(RequestIdFilter.HEADER);
    }
}
