package com.worklify.domain.notification.model;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class NotificationTest {

    @Test
    void catNoiDungQuaDaiDeVuaCotTrongDb() {
        Notification n = Notification.create(1L, "a".repeat(400), "b".repeat(2000), "/x");
        assertThat(n.getTitle()).hasSize(Notification.MAX_TITLE).endsWith("…");
        assertThat(n.getMessage()).hasSize(Notification.MAX_MESSAGE).endsWith("…");
        assertThat(n.getReadAt()).isNull();
    }

    @Test
    void phaiCoNguoiNhanVaTieuDe() {
        assertThatThrownBy(() -> Notification.create(null, "x", null, null)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> Notification.create(1L, " ", null, null)).isInstanceOf(IllegalArgumentException.class);
    }
}
