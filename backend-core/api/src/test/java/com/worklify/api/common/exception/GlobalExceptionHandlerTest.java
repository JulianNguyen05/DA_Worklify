package com.worklify.api.common.exception;

import com.worklify.application.candidate.dto.CandidateProfileRequest;
import com.worklify.application.candidate.dto.EducationRequest;
import com.worklify.application.candidate.dto.ExperienceRequest;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;

import java.math.BigDecimal;
import java.sql.DataTruncation;
import java.sql.SQLIntegrityConstraintViolationException;
import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;

/** Dữ liệu người dùng nhập sai phải ra 400 kèm lý do, không bị báo nhầm là "trùng dữ liệu" (409). */
class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();
    private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

    @Test
    void chuoiDaiHonCotLa400ConTrungDuLieuLa409() {
        var tooLong = new DataIntegrityViolationException("x", new DataTruncation(1, false, false, 300, 255));
        var duplicate = new DataIntegrityViolationException("x", new SQLIntegrityConstraintViolationException("dup"));
        assertThat(handler.handleDataIntegrity(tooLong).getStatusCode().value()).isEqualTo(400);
        assertThat(handler.handleDataIntegrity(duplicate).getStatusCode().value()).isEqualTo(409);
    }

    @Test
    void ngayKetThucTruocNgayBatDauBiTuChoiTruKhiDangLam() {
        ExperienceRequest r = new ExperienceRequest();
        r.setCompanyName("Công ty A");
        r.setStartDate(LocalDate.of(2024, 1, 1));
        r.setEndDate(LocalDate.of(2020, 1, 1));
        assertThat(messages(r)).containsExactly("Ngày kết thúc không được trước ngày bắt đầu");
        r.setCurrent(true);
        assertThat(messages(r)).isEmpty();
        r.setCurrent(false);
        r.setEndDate(null);
        assertThat(messages(r)).isEmpty();
    }

    @Test
    void hoSoVaHocVanBaoDungOSai() {
        CandidateProfileRequest p = new CandidateProfileRequest();
        p.setFullName("An");
        p.setPhone("9".repeat(21));
        assertThat(messages(p)).containsExactly("Số điện thoại tối đa 20 ký tự");
        p.setPhone(null);
        p.setDob(LocalDate.now().plusDays(1));
        assertThat(messages(p)).containsExactly("Ngày sinh phải trước hôm nay");

        EducationRequest e = new EducationRequest();
        e.setSchoolName("Trường A");
        e.setGpa(new BigDecimal("-1"));
        assertThat(messages(e)).containsExactly("GPA không được âm");
    }

    @Test
    void danhSachBoCucCoPhanTuTrongLaLoiNhapLieu() {
        var r = new com.worklify.application.candidate.dto.ProfileLayoutReorderRequest();
        r.setItems(java.util.Collections.singletonList(null));
        assertThat(messages(r)).containsExactly("Danh sách block có phần tử trống");
    }

    private java.util.List<String> messages(Object dto) {
        return validator.validate(dto).stream().map(v -> v.getMessage()).toList();
    }
}
