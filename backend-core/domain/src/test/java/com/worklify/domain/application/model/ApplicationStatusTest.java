package com.worklify.domain.application.model;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

import static com.worklify.domain.application.model.ApplicationStatus.*;
import static org.assertj.core.api.Assertions.assertThat;

class ApplicationStatusTest {

    @Test
    void quyTrinhTuyenDungDiTheoDungThuTu() {
        assertThat(PENDING.nextStatuses()).containsExactlyInAnyOrder(REVIEWED, REJECTED);
        assertThat(REVIEWED.nextStatuses()).containsExactlyInAnyOrder(INTERVIEW_SCHEDULED, ACCEPTED, REJECTED);
        assertThat(INTERVIEW_SCHEDULED.nextStatuses()).containsExactlyInAnyOrder(ACCEPTED, REJECTED);
    }

    @Test
    void khongDuocNhayCocHoacQuayLui() {
        assertThat(PENDING.canMoveTo(ACCEPTED)).isFalse();
        assertThat(PENDING.canMoveTo(INTERVIEW_SCHEDULED)).isFalse();
        assertThat(REVIEWED.canMoveTo(PENDING)).isFalse();
        assertThat(INTERVIEW_SCHEDULED.canMoveTo(REVIEWED)).isFalse();
    }

    @ParameterizedTest
    @EnumSource(value = ApplicationStatus.class, names = {"ACCEPTED", "REJECTED", "WITHDRAWN"})
    void trangThaiKetThucKhongDoiDuocNua(ApplicationStatus finalStatus) {
        assertThat(finalStatus.nextStatuses()).isEmpty();
        for (ApplicationStatus s : ApplicationStatus.values()) {
            assertThat(finalStatus.canMoveTo(s)).isFalse();
        }
    }

    @Test
    void nhaTuyenDungKhongTuChuyenDonSangDaRut() {
        for (ApplicationStatus s : ApplicationStatus.values()) {
            assertThat(s.canMoveTo(WITHDRAWN)).isFalse();
        }
    }

    @Test
    void chiNopLaiDuocSauKhiRutHoacBiTuChoi() {
        assertThat(WITHDRAWN.allowsReapply()).isTrue();
        assertThat(REJECTED.allowsReapply()).isTrue();
        assertThat(PENDING.allowsReapply()).isFalse();
        assertThat(REVIEWED.allowsReapply()).isFalse();
        assertThat(INTERVIEW_SCHEDULED.allowsReapply()).isFalse();
        assertThat(ACCEPTED.allowsReapply()).isFalse();
    }

    @Test
    void rutDonGiuLaiLichSu() {
        Application app = Application.createNew(1L, 2L, 3L, null, 1);
        java.time.LocalDateTime now = java.time.LocalDateTime.of(2026, 12, 22, 9, 0);
        app.withdraw(now);
        assertThat(app.getStatus()).isEqualTo(WITHDRAWN);
        assertThat(app.getWithdrawnAt()).isEqualTo(now);
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> app.withdraw(now))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void khongTaoDuocLanNopThu4() {
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> Application.createNew(1L, 2L, 3L, null, 4))
                .isInstanceOf(IllegalStateException.class);
        assertThat(Application.createNew(1L, 2L, 3L, null, 3).getAttemptNo()).isEqualTo(3);
    }
}
