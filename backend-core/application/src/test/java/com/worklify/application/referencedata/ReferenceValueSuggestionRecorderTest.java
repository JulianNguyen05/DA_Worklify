package com.worklify.application.referencedata;

import com.worklify.domain.referencedata.model.ReferenceValueSuggestion;
import com.worklify.domain.referencedata.model.SuggestionRequester;
import com.worklify.domain.referencedata.model.SuggestionStatus;
import com.worklify.domain.referencedata.model.SuggestionType;
import com.worklify.domain.referencedata.repository.ReferenceValueSuggestionRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Đề xuất trùng (cùng type + tên, không phân biệt hoa thường) được gộp vào đề xuất đang chờ duyệt. */
@ExtendWith(MockitoExtension.class)
class ReferenceValueSuggestionRecorderTest {

    @Mock ReferenceValueSuggestionRepository repository;
    @InjectMocks ReferenceValueSuggestionRecorder recorder;

    private static ReferenceValueSuggestion pending(Long id, String name, Long userId) {
        return ReferenceValueSuggestion.restore(id, "SKILL", name, userId, SuggestionType.CREATE, null,
                SuggestionStatus.PENDING, null, null, LocalDateTime.now(), null);
    }

    @Test
    void deXuatTrungDuocGopVaoDongDangChoDuyet() {
        when(repository.findPendingCreate("SKILL", "rust")).thenReturn(Optional.of(pending(5L, "Rust", 1L)));

        ReferenceValueSuggestion result = recorder.record("skill", "  rust ", 2L, "Thành thạo");

        assertThat(result.getId()).isEqualTo(5L);
        verify(repository, never()).save(any());
        ArgumentCaptor<SuggestionRequester> captor = ArgumentCaptor.forClass(SuggestionRequester.class);
        verify(repository).addRequester(captor.capture());
        assertThat(captor.getValue().getSuggestionId()).isEqualTo(5L);
        assertThat(captor.getValue().getUserId()).isEqualTo(2L);
        assertThat(captor.getValue().getLevel()).isEqualTo("Thành thạo");
    }

    @Test
    void chuaCoThiTaoDeXuatMoiVaGhiNguoiDeXuat() {
        when(repository.findPendingCreate("SKILL", "Rust")).thenReturn(Optional.empty());
        when(repository.save(any())).thenAnswer(inv -> {
            ReferenceValueSuggestion s = inv.getArgument(0);
            return ReferenceValueSuggestion.restore(9L, s.getType(), s.getName(), s.getRequestedByUserId(),
                    s.getRequestType(), null, s.getStatus(), null, null, s.getCreatedAt(), null);
        });

        ReferenceValueSuggestion result = recorder.record("SKILL", "Rust", 1L, null);

        assertThat(result.getId()).isEqualTo(9L);
        assertThat(result.getRequestType()).isEqualTo(SuggestionType.CREATE);
        ArgumentCaptor<SuggestionRequester> captor = ArgumentCaptor.forClass(SuggestionRequester.class);
        verify(repository).addRequester(captor.capture());
        assertThat(captor.getValue().getSuggestionId()).isEqualTo(9L);
        assertThat(captor.getValue().getLevel()).isNull();
    }

    @Test
    void khongNhanLoaiDanhMucLa() {
        assertThatThrownBy(() -> recorder.record("CITY", "Hà Nội", 1L, null))
                .isInstanceOf(IllegalArgumentException.class);
        verify(repository, never()).save(any());
    }
}
