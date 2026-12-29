package com.worklify.domain.job.model;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.NullAndEmptySource;
import org.junit.jupiter.params.provider.ValueSource;

import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JobPostingTest {

    private static final LocalDateTime IN_30_DAYS = LocalDateTime.now().plusDays(30);

    private static JobPosting newJob(String salaryRange, Integer min, Integer max) {
        return JobPosting.createNewJob(1L, "Backend Developer", "Mô tả", "Yêu cầu", salaryRange, min, max,
                "Hà Nội", "FULL_TIME", IN_30_DAYS);
    }

    @Test
    void tinMoiChoDuyetVaChuaNhanHoSo() {
        JobPosting job = newJob("15 - 25 triệu", null, null);
        assertThat(job.getStatus()).isEqualTo(JobStatus.PENDING);
        assertThat(job.isOpenForApplications(LocalDateTime.now())).isFalse();
    }

    @Test
    void tinDaDuyetNhanHoSoDenKhiHetHan() {
        JobPosting job = newJob(null, 10, 20);
        job.publish();
        assertThat(job.isOpenForApplications(LocalDateTime.now())).isTrue();
        assertThat(job.isOpenForApplications(IN_30_DAYS.plusMinutes(1))).isFalse();
    }

    @Test
    void tinDaDongKhongNhanHoSoVaKhongSuaDuoc() {
        JobPosting job = newJob(null, 10, 20);
        job.publish();
        job.closeJob();
        assertThat(job.isOpenForApplications(LocalDateTime.now())).isFalse();
        assertThatThrownBy(job::closeJob).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> job.extendDeadline(IN_30_DAYS.plusDays(7), LocalDateTime.now())).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> job.updateDetails("Tiêu đề mới", "", "", null, null, null, "", "", IN_30_DAYS))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void tinDongKhiChuaDuocDuyetThiKhongCongKhai() {
        JobPosting pending = newJob(null, 10, 20);
        pending.closeJob();
        assertThat(pending.isPubliclyViewable()).isFalse();

        JobPosting rejected = newJob(null, 10, 20);
        rejected.reject("Thu phí ứng viên");
        rejected.closeJob();
        assertThat(rejected.isPubliclyViewable()).isFalse();

        JobPosting edited = newJob(null, 10, 20);
        edited.publish();
        assertThat(edited.isPubliclyViewable()).isTrue();
        edited.updateDetails("Nội dung mới", "Mô tả", "Yêu cầu", null, 20, 30, "Hà Nội", "FULL_TIME", IN_30_DAYS);
        edited.closeJob();
        assertThat(edited.isPubliclyViewable()).isFalse();

        JobPosting approved = newJob(null, 10, 20);
        approved.publish();
        approved.closeJob();
        assertThat(approved.isPubliclyViewable()).isTrue();
    }

    @Test
    void khongDuyetTinDaQuaHanNop() {
        JobPosting job = JobPosting.builder().id(1L).title("T").status(JobStatus.PENDING)
                .expiresAt(LocalDateTime.now().minusMinutes(1)).build();
        assertThatThrownBy(job::publish).isInstanceOf(IllegalStateException.class).hasMessageContaining("quá hạn");
        assertThat(job.getStatus()).isEqualTo(JobStatus.PENDING);
    }

    @Test
    void suaTinDaDuyetThiPhaiDuyetLai() {
        JobPosting job = newJob(null, 10, 20);
        job.publish();
        job.updateDetails("Senior Backend", "Mô tả", "Yêu cầu", null, 20, 30, "Hà Nội", "FULL_TIME", IN_30_DAYS);
        assertThat(job.getStatus()).isEqualTo(JobStatus.PENDING);
        assertThat(job.getSalaryMin()).isEqualTo(20);
    }

    @Test
    void chiDuyetHoacTuChoiTinDangChoDuyet() {
        JobPosting job = newJob(null, null, null);
        job.reject("Nội dung chưa phù hợp");
        assertThat(job.getStatus()).isEqualTo(JobStatus.REJECTED);
        assertThatThrownBy(job::publish).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void kiemTraDuLieuKhiTaoTin() {
        assertThatThrownBy(() -> JobPosting.createNewJob(1L, " ", null, null, null, null, null, null, null, IN_30_DAYS))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> JobPosting.createNewJob(1L, "Dev", null, null, null, null, null, null, null,
                LocalDateTime.now().minusDays(1)))
                .hasMessageContaining("Hạn nộp");
        assertThatThrownBy(() -> newJob(null, 30, 10)).hasMessageContaining("tối thiểu");
        assertThatThrownBy(() -> newJob(null, -1, 10)).hasMessageContaining("âm");
    }

    @Test
    void giaHanTinDaDuyetKhongPhaiDuyetLai() {
        JobPosting job = newJob(null, null, null);
        LocalDateTime now = LocalDateTime.now();
        // tin chưa duyệt thì không gia hạn được
        assertThatThrownBy(() -> job.extendDeadline(IN_30_DAYS.plusDays(5), now)).isInstanceOf(IllegalStateException.class);
        job.publish();
        assertThatThrownBy(() -> job.extendDeadline(IN_30_DAYS, now)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> job.extendDeadline(now.minusDays(1), now)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> job.extendDeadline(now.plusDays(400), now)).isInstanceOf(IllegalArgumentException.class);
        job.extendDeadline(IN_30_DAYS.plusDays(5), now);
        assertThat(job.getExpiresAt()).isEqualTo(IN_30_DAYS.plusDays(5));
        assertThat(job.getStatus()).isEqualTo(JobStatus.ACTIVE);
    }

    @Test
    void luongTuDoDuocDocTuChuoiKhiKhongNhapSo() {
        JobPosting job = newJob("15 - 25 triệu", null, null);
        assertThat(job.getSalaryMin()).isEqualTo(15);
        assertThat(job.getSalaryMax()).isEqualTo(25);
    }

    @ParameterizedTest
    @CsvSource(nullValues = "null", value = {
            "'15 - 25 triệu',     15,   25",
            "'25-15 triệu',       15,   25",
            "'Lên đến 30 triệu',  null, 30",
            "'Từ 10 triệu',       10,   null",
            "'12,5 triệu',        13,   13",
            "'15000000 - 20000000', 15, 20",
            "'15.000.000 - 20.000.000 VNĐ', 15, 20",
            "'15,000,000 - 20,000,000', 15, 20",
            "'Lên đến 35.000.000đ', null, 35",
            "'1.5 - 2,5 triệu',   2,    3",
            "'20 triệu/tháng',    20,   20",
            "'10 - 20 triệu + hoa hồng', 10, 20",
    })
    void docKhoangLuong(String text, Integer min, Integer max) {
        assertThat(JobPosting.parseSalaryRange(text)).containsExactly(min, max);
    }

    @ParameterizedTest
    @NullAndEmptySource
    @ValueSource(strings = {"Thoả thuận", "1000 - 2000 USD", "$1500", "25.000đ/giờ", "25.000 đ / giờ", "300.000đ/ngày",
            "Lương theo ca", "25.000 VNĐ", "200k/h"})
    void boQuaLuongKhongDocDuoc(String text) {
        assertThat(JobPosting.parseSalaryRange(text)).isNull();
    }

    @Test
    void hanNopKhiTaoTinKhongQua365Ngay() {
        // Trước đây tạo tin với hạn 2099 vẫn được, lách giới hạn 365 ngày của gia hạn
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> JobPosting.createNewJob(1L, "T", "D", "R", null, 10, 20,
                        "Hà Nội", "FULL_TIME", java.time.LocalDateTime.now().plusDays(JobPosting.MAX_EXTEND_DAYS + 1)))
                .isInstanceOf(IllegalArgumentException.class);
        JobPosting ok = JobPosting.createNewJob(1L, "T", "D", "R", null, 10, 20,
                "Hà Nội", "FULL_TIME", java.time.LocalDateTime.now().plusDays(JobPosting.MAX_EXTEND_DAYS - 1));
        org.assertj.core.api.Assertions.assertThat(ok.getExpiresAt()).isNotNull();
    }

    // ===== A20: mở lại tin đã đóng =====

    private static JobPosting approvedThenClosed() {
        JobPosting job = JobPosting.createNewJob(1L, "Dev", "Mô tả", null, null, null, null, "Hà Nội", "FULL_TIME", IN_30_DAYS);
        job.publish();
        job.closeJob();
        return job;
    }

    @Test
    void moLaiTinDaDuyetThiHienNgayKhongCanDuyetLai() {
        JobPosting job = approvedThenClosed();
        LocalDateTime now = LocalDateTime.now();
        assertThat(job.reopen(now.plusDays(15), now)).isFalse();
        assertThat(job.getStatus()).isEqualTo(JobStatus.ACTIVE);
        assertThat(job.getExpiresAt()).isEqualTo(now.plusDays(15));
    }

    @Test
    void moLaiTinChuaTungDuyetThiVeChoDuyet() {
        JobPosting job = JobPosting.createNewJob(1L, "Dev", "Mô tả", null, null, null, null, "Hà Nội", "FULL_TIME", IN_30_DAYS);
        job.closeJob();
        LocalDateTime now = LocalDateTime.now();
        assertThat(job.reopen(now.plusDays(15), now)).isTrue();
        assertThat(job.getStatus()).isEqualTo(JobStatus.PENDING);
    }

    @Test
    void suaNoiDungSauKhiDuyetThiMoLaiPhaiDuyetLai() {
        JobPosting job = JobPosting.createNewJob(1L, "Dev", "Mô tả", null, null, null, null, "Hà Nội", "FULL_TIME", IN_30_DAYS);
        job.publish();
        job.updateDetails("Dev 2", "Mô tả mới", null, null, null, null, "Hà Nội", "FULL_TIME", IN_30_DAYS);
        job.closeJob();
        LocalDateTime now = LocalDateTime.now();
        assertThat(job.reopen(now.plusDays(10), now)).isTrue();
        assertThat(job.getStatus()).isEqualTo(JobStatus.PENDING);
    }

    @Test
    void moLaiChiApDungChoTinDaDongVaHanNopHopLe() {
        LocalDateTime now = LocalDateTime.now();
        JobPosting active = JobPosting.createNewJob(1L, "Dev", "Mô tả", null, null, null, null, "Hà Nội", "FULL_TIME", IN_30_DAYS);
        active.publish();
        assertThatThrownBy(() -> active.reopen(now.plusDays(5), now)).isInstanceOf(IllegalStateException.class);

        JobPosting closed = approvedThenClosed();
        assertThatThrownBy(() -> closed.reopen(now.minusDays(1), now)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> closed.reopen(now.plusDays(JobPosting.MAX_EXTEND_DAYS + 1), now))
                .isInstanceOf(IllegalArgumentException.class);
        assertThat(closed.getStatus()).isEqualTo(JobStatus.CLOSED);
    }

    // ===== Lĩnh vực =====

    @Test
    void linhVucChiNhanGiaTriTrongDanhSach() {
        JobPosting job = JobPosting.createNewJob(1L, "Dev", "Mô tả", null, null, null, null, "Hà Nội", "FULL_TIME", IN_30_DAYS);
        job.changeIndustry("  công nghệ thông tin ");
        assertThat(job.getIndustry()).isEqualTo("Công nghệ thông tin");
        job.changeIndustry("");
        assertThat(job.getIndustry()).isNull();
        assertThatThrownBy(() -> job.changeIndustry("Ngành bịa")).isInstanceOf(IllegalArgumentException.class);
    }

    @ParameterizedTest
    @CsvSource({
            "Fintech, Tài chính - Ngân hàng",
            "Công nghệ thông tin, Công nghệ thông tin",
            "Bán lẻ, Kinh doanh - Bán hàng",
            "Sản xuất, Sản xuất - Kỹ thuật",
            "Giáo dục - Đào tạo, Giáo dục - Đào tạo",
            "Thương mại điện tử, Kinh doanh - Bán hàng",
            "Phần mềm & dịch vụ CNTT, Công nghệ thông tin",
    })
    void quyDoiLinhVucCongTy(String company, String expected) {
        assertThat(JobIndustry.fromCompanyIndustry(company)).isEqualTo(expected);
    }

    @Test
    void khongDoanDuocLinhVucCongTyThiDeTrong() {
        assertThat(JobIndustry.fromCompanyIndustry("Đa ngành")).isNull();
        assertThat(JobIndustry.fromCompanyIndustry(null)).isNull();
        JobPosting job = JobPosting.createNewJob(1L, "Dev", "Mô tả", null, null, null, null, "Hà Nội", "FULL_TIME", IN_30_DAYS);
        assertThat(job.backfillIndustryFromCompany("Fintech")).isTrue();
        assertThat(job.backfillIndustryFromCompany("Bán lẻ")).isFalse(); // đã có thì giữ
        assertThat(job.getIndustry()).isEqualTo("Tài chính - Ngân hàng");
    }
}
