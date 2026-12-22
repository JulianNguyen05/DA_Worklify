package com.worklify.domain.application.model;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ApplicationTest {

    private Application newApp() {
        return Application.createNew(1L, 2L, 3L, null, 1);
    }

    @Test
    void updateStatusStoresTrimmedNoteAndTime() {
        Application app = newApp();
        app.updateStatus(ApplicationStatus.REVIEWED, "  Hẹn phỏng vấn 9h thứ Hai  ");
        assertThat(app.getStatus()).isEqualTo(ApplicationStatus.REVIEWED);
        assertThat(app.getStatusNote()).isEqualTo("Hẹn phỏng vấn 9h thứ Hai");
        assertThat(app.getStatusUpdatedAt()).isNotNull();
    }

    @Test
    void blankNoteClearsPreviousNote() {
        Application app = newApp();
        app.updateStatus(ApplicationStatus.REVIEWED, "Ghi chú cũ");
        app.updateStatus(ApplicationStatus.INTERVIEW_SCHEDULED, "   ");
        assertThat(app.getStatusNote()).isNull();
    }

    @Test
    void invalidTransitionKeepsOldState() {
        Application app = newApp();
        assertThatThrownBy(() -> app.updateStatus(ApplicationStatus.ACCEPTED, "x"))
                .isInstanceOf(IllegalStateException.class);
        assertThat(app.getStatus()).isEqualTo(ApplicationStatus.PENDING);
        assertThat(app.getStatusNote()).isNull();
    }

    @Test
    void tooLongNoteIsRejected() {
        Application app = newApp();
        assertThatThrownBy(() -> app.updateStatus(ApplicationStatus.REVIEWED, "a".repeat(1001)))
                .isInstanceOf(IllegalArgumentException.class);
        assertThat(app.getStatus()).isEqualTo(ApplicationStatus.PENDING);
    }
}
