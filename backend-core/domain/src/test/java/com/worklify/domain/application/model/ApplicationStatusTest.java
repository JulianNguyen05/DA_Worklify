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
    @EnumSource(value = ApplicationStatus.class, names = {"ACCEPTED", "REJECTED"})
    void trangThaiKetThucKhongDoiDuocNua(ApplicationStatus finalStatus) {
        assertThat(finalStatus.nextStatuses()).isEmpty();
        for (ApplicationStatus s : ApplicationStatus.values()) {
            assertThat(finalStatus.canMoveTo(s)).isFalse();
        }
    }
}
