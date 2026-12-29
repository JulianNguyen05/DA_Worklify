package com.worklify.domain.interview.model;

import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class InterviewTest {

    private static final LocalDateTime NOW = LocalDateTime.of(2026, 12, 23, 10, 0);
    private static final String LINK = "https://meet.example.com/abc";

    private static Interview online(LocalDateTime at) {
        return Interview.schedule(1L, at, 60, InterviewMode.ONLINE, LINK, null, NOW);
    }

    @Test
    void nhacTruoc24GioDatGapThiTruoc2GioSatGioThiThoi() {
        assertThat(online(NOW.plusDays(3)).getRemindAt()).isEqualTo(NOW.plusDays(2));
        assertThat(online(NOW.plusHours(5)).getRemindAt()).isEqualTo(NOW.plusHours(3));
        assertThat(online(NOW.plusHours(1)).getRemindAt()).isNull();
    }

    @Test
    void tuChoiLichKhongHopLe() {
        assertThatThrownBy(() -> online(NOW)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> online(NOW.plusDays(181))).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> Interview.schedule(1L, NOW.plusDays(1), 10, InterviewMode.PHONE, null, null, NOW))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> Interview.schedule(1L, NOW.plusDays(1), 60, InterviewMode.ONSITE, " ", null, NOW))
                .hasMessageContaining("địa chỉ");
    }

    @Test
    void linkChiNhanHttpVaCoTheGuiSau() {
        assertThatThrownBy(() -> Interview.schedule(1L, NOW.plusDays(1), 60, InterviewMode.ONLINE,
                "javascript:alert(1)", null, NOW)).hasMessageContaining("http");
        assertThat(Interview.schedule(1L, NOW.plusDays(1), 60, InterviewMode.ONLINE, "", null, NOW).getLocation()).isNull();
    }

    @Test
    void themLinkKhongLamMatLoiXacNhanNhungDoiGioThiCo() {
        Interview i = online(NOW.plusDays(3));
        i.confirm("ok", NOW);
        i.reschedule(NOW.plusDays(3), 45, InterviewMode.ONLINE, LINK + "2", "Mang laptop", NOW);
        assertThat(i.getStatus()).isEqualTo(InterviewStatus.CONFIRMED);

        i.reschedule(NOW.plusDays(4), 45, InterviewMode.ONLINE, LINK, null, NOW);
        assertThat(i.getStatus()).isEqualTo(InterviewStatus.PROPOSED);
        assertThat(i.getCandidateMessage()).isNull();
        assertThat(i.getRemindAt()).isEqualTo(NOW.plusDays(3));
    }

    @Test
    void doiDiaChiHoacKeoDaiBuoiHenThiPhaiXacNhanLai() {
        Interview i = Interview.schedule(1L, NOW.plusDays(3), 30, InterviewMode.ONSITE, "1 Lê Lợi, Quận 1", null, NOW);
        i.confirm(null, NOW);
        i.reschedule(NOW.plusDays(3), 30, InterviewMode.ONSITE, " 1 Lê Lợi, Quận 1 ", "Mang laptop", NOW);
        assertThat(i.getStatus()).isEqualTo(InterviewStatus.CONFIRMED);

        i.reschedule(NOW.plusDays(3), 30, InterviewMode.ONSITE, "99 Cầu Giấy, Hà Nội", null, NOW);
        assertThat(i.getStatus()).isEqualTo(InterviewStatus.PROPOSED);

        i.confirm(null, NOW);
        i.reschedule(NOW.plusDays(3), 240, InterviewMode.ONSITE, "99 Cầu Giấy, Hà Nội", null, NOW);
        assertThat(i.getStatus()).isEqualTo(InterviewStatus.PROPOSED);
    }

    @Test
    void xinDoiLichPhaiCoLyDoVaTatNhacLich() {
        Interview i = online(NOW.plusDays(3));
        i.confirm(null, NOW);
        assertThatThrownBy(() -> i.requestChange("  ", NOW)).isInstanceOf(IllegalArgumentException.class);
        i.requestChange("Em bận, xin dời sang thứ Sáu", NOW);
        assertThat(i.getStatus()).isEqualTo(InterviewStatus.CHANGE_REQUESTED);
        assertThat(i.getRemindAt()).isNull();
        assertThatThrownBy(() -> i.confirm(null, NOW)).isInstanceOf(IllegalStateException.class);

        // NTD giữ nguyên giờ: vẫn phải hỏi lại ứng viên và bật lại lời nhắc
        i.reschedule(NOW.plusDays(3), 60, InterviewMode.ONLINE, LINK, null, NOW);
        assertThat(i.getStatus()).isEqualTo(InterviewStatus.PROPOSED);
        assertThat(i.getRemindAt()).isNotNull();
    }

    @Test
    void lichDaQuaThiKhongTraLoiDuoc() {
        Interview i = online(NOW.plusDays(1));
        assertThatThrownBy(() -> i.confirm(null, NOW.plusDays(1))).isInstanceOf(IllegalStateException.class);
    }
}
