package com.worklify.application.admin.dto;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ModerationActionTest {

    @Test
    void nhanApprovedVaRejected() {
        assertThat(ModerationAction.isApprove("APPROVED")).isTrue();
        assertThat(ModerationAction.isApprove("approve")).isTrue();
        assertThat(ModerationAction.isApprove("REJECTED")).isFalse();
        assertThat(ModerationAction.isApprove(" reject ")).isFalse();
    }

    @Test
    void giaTriLaKhongBiCoiLaTuChoi() {
        // Trước đây mọi giá trị khác "APPROVED" (kể cả "APPROVE" như comment DTO ghi) đều thành từ chối
        assertThatThrownBy(() -> ModerationAction.isApprove("OK")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> ModerationAction.isApprove(null)).isInstanceOf(IllegalArgumentException.class);
    }
}
