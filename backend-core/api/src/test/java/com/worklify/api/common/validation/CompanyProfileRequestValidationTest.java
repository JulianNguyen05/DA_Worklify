package com.worklify.api.common.validation;

import com.worklify.application.employer.dto.CompanyProfileRequest;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import static org.assertj.core.api.Assertions.assertThat;

/** Website công ty hiện thành link ở trang admin và trang công khai: chỉ nhận http(s) hoặc tên miền. */
class CompanyProfileRequestValidationTest {

    private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

    private boolean websiteValid(String website) {
        CompanyProfileRequest req = new CompanyProfileRequest();
        req.setCompanyName("Công ty A");
        req.setWebsite(website);
        return validator.validate(req).isEmpty();
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "https://finnova.vn", "HTTP://a.b/c?d=1", "finnova.vn", "www.finnova.vn/gioi-thieu"})
    void nhanDiaChiWebBinhThuong(String website) {
        assertThat(websiteValid(website)).isTrue();
    }

    @ParameterizedTest
    @ValueSource(strings = {"javascript:alert(document.domain)", "JavaScript:alert(1)", "data:text/html,<b>x</b>",
            "vbscript:msgbox", "http://a b", "localhost"})
    void chanGiaoThucNguyHiemVaChuoiLa(String website) {
        assertThat(websiteValid(website)).isFalse();
    }

    @org.junit.jupiter.api.Test
    void khongNhapWebsiteVanHopLe() {
        assertThat(websiteValid(null)).isTrue();
    }
}
