package com.worklify.domain.employer.model;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Quy trình xác minh doanh nghiệp: chỉ duyệt/từ chối hồ sơ đang chờ, từ chối phải có lý do. */
class CompanyProfileTest {

    private CompanyProfile pending() {
        return CompanyProfile.createInitial(1L, "Công ty A", "https://a.vn", "Mô tả");
    }

    @Test
    void tuChoiLuuLyDoVaDuyetLaiThiXoaLyDo() {
        CompanyProfile company = pending();
        company.reject("  Thiếu giấy phép kinh doanh ");
        assertThat(company.getVerificationStatus()).isEqualTo(VerificationStatus.REJECTED);
        assertThat(company.getRejectionReason()).isEqualTo("Thiếu giấy phép kinh doanh");
        assertThat(company.isApproved()).isFalse();

        // Sửa hồ sơ -> chờ duyệt lại, lý do cũ vẫn giữ để NTD biết đã sửa gì
        company.reviseProfile("Công ty A (đã sửa)", "https://a.vn", "Mô tả mới");
        assertThat(company.getVerificationStatus()).isEqualTo(VerificationStatus.PENDING);
        assertThat(company.getRejectionReason()).isEqualTo("Thiếu giấy phép kinh doanh");

        company.approve();
        assertThat(company.isApproved()).isTrue();
        assertThat(company.getRejectionReason()).isNull();
    }

    @Test
    void tuChoiKhongCoLyDoBiChan() {
        assertThatThrownBy(() -> pending().reject("  "))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void khongDuyetHoacTuChoiHoSoDaXuLy() {
        CompanyProfile company = pending();
        company.approve();
        assertThatThrownBy(company::approve).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> company.reject("Spam")).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void doiThongTinChungThiPhaiDuyetLai_giuNguyenThiKhong() {
        CompanyProfile company = pending();
        CompanyDetails details = new CompanyDetails(" Fintech ", "100-499", 2015, "12 Nguyễn Huệ, Quận 1");
        company.reviseProfile("Công ty A", "https://a.vn", "Mô tả", details);
        company.approve();
        assertThat(company.getIndustry()).isEqualTo("Fintech");

        // Gửi lại đúng dữ liệu cũ (chuỗi rỗng = chưa nhập) -> vẫn giữ trạng thái đã duyệt
        company.reviseProfile("Công ty A", "https://a.vn", "Mô tả",
                new CompanyDetails("Fintech", "100-499", 2015, "12 Nguyễn Huệ, Quận 1"));
        assertThat(company.isApproved()).isTrue();

        company.reviseProfile("Công ty A", "https://a.vn", "Mô tả",
                new CompanyDetails("Fintech", "500-999", 2015, "12 Nguyễn Huệ, Quận 1"));
        assertThat(company.getVerificationStatus()).isEqualTo(VerificationStatus.PENDING);
    }

    @Test
    void thongTinChungSaiGiaTriBiChan() {
        assertThatThrownBy(() -> new CompanyDetails(null, "khoảng 50", null, null))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new CompanyDetails(null, null, 1700, null))
                .isInstanceOf(IllegalArgumentException.class);
        assertThat(new CompanyDetails("  ", "", null, " ")).isEqualTo(CompanyDetails.EMPTY);
    }
}
