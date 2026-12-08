package com.worklify.application.admin.service.impl;

import com.worklify.application.common.exception.EmailDeliveryException;
import com.worklify.application.common.port.EmailSenderPort;
import com.worklify.domain.admin.repository.SystemLogRepository;
import com.worklify.domain.auth.model.User;
import com.worklify.domain.auth.repository.UserRepository;
import com.worklify.domain.candidate.model.CandidateProfile;
import com.worklify.domain.candidate.model.CandidateSkill;
import com.worklify.domain.candidate.repository.CandidateProfileRepository;
import com.worklify.domain.candidate.repository.CandidateSkillRepository;
import com.worklify.domain.candidate.repository.LanguageRepository;
import com.worklify.domain.common.valueobject.EmailAddress;
import com.worklify.domain.referencedata.model.ReferenceValue;
import com.worklify.domain.referencedata.model.ReferenceValueSuggestion;
import com.worklify.domain.referencedata.model.SuggestionRequester;
import com.worklify.domain.referencedata.model.SuggestionStatus;
import com.worklify.domain.referencedata.model.SuggestionType;
import com.worklify.domain.referencedata.repository.ReferenceValueRepository;
import com.worklify.domain.referencedata.repository.ReferenceValueSuggestionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Duyệt đề xuất CREATE: tự thêm vào hồ sơ mọi người đề xuất và báo email; từ chối phải có lý do. */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class AdminSuggestionModerationTest {

    @Mock UserRepository userRepository;
    @Mock SystemLogRepository systemLogRepository;
    @Mock EmailSenderPort emailSenderPort;
    @Mock ReferenceValueRepository referenceValueRepository;
    @Mock ReferenceValueSuggestionRepository suggestionRepository;
    @Mock CandidateSkillRepository candidateSkillRepository;
    @Mock LanguageRepository languageRepository;
    @Mock CandidateProfileRepository candidateProfileRepository;
    @InjectMocks AdminServiceImpl service;

    private static final Long ADMIN_ID = 7L;
    private ReferenceValueSuggestion suggestion;

    @BeforeEach
    void setUp() {
        // Người gửi đầu tiên là user 1; user 2 đề xuất trùng (được gộp) và chọn "Thành thạo"
        suggestion = ReferenceValueSuggestion.restore(5L, "SKILL", "Rust", 1L, SuggestionType.CREATE, null,
                SuggestionStatus.PENDING, null, null, LocalDateTime.now(), null);
        when(suggestionRepository.findById(5L)).thenReturn(Optional.of(suggestion));
        when(suggestionRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(suggestionRepository.findRequesters(5L)).thenReturn(List.of(
                SuggestionRequester.of(5L, 1L, null),
                SuggestionRequester.of(5L, 2L, "Thành thạo")));
        for (long userId = 1; userId <= 2; userId++) {
            when(userRepository.findById(userId)).thenReturn(Optional.of(
                    User.builder().id(userId).email(new EmailAddress("uv" + userId + "@example.com")).build()));
            when(candidateProfileRepository.findByUserId(userId)).thenReturn(Optional.of(
                    CandidateProfile.builder().id(100L + userId).userId(userId).fullName("UV " + userId).build()));
        }
    }

    @Test
    void duyetThemKyNangVaoHoSoTatCaNguoiDeXuat() {
        when(referenceValueRepository.findByTypeAndNameIgnoreCase("SKILL", "Rust")).thenReturn(Optional.empty());
        when(referenceValueRepository.save(any())).thenReturn(ReferenceValue.restore(40L, "SKILL", "Rust"));
        when(candidateSkillRepository.findByCandidateId(101L)).thenReturn(List.of());
        when(candidateSkillRepository.findByCandidateId(102L)).thenReturn(List.of(
                CandidateSkill.builder().candidateId(102L).skillId(3L).displayOrder(4).build()));

        var response = service.approveSuggestion(ADMIN_ID, 5L);

        assertThat(response.getStatus()).isEqualTo(SuggestionStatus.APPROVED);
        assertThat(response.getRequesterCount()).isEqualTo(2);
        ArgumentCaptor<CandidateSkill> captor = ArgumentCaptor.forClass(CandidateSkill.class);
        verify(candidateSkillRepository, times(2)).save(captor.capture());
        List<CandidateSkill> saved = captor.getAllValues();
        assertThat(saved).extracting(CandidateSkill::getCandidateId).containsExactly(101L, 102L);
        assertThat(saved).extracting(CandidateSkill::getSkillId).containsOnly(40L);
        assertThat(saved.get(0).getLevel()).isEqualTo("Trung bình"); // chưa chọn → mặc định
        assertThat(saved.get(1).getLevel()).isEqualTo("Thành thạo");
        assertThat(saved.get(1).getDisplayOrder()).isEqualTo(5);
        verify(emailSenderPort).send(eq("uv1@example.com"), anyString(), contains("Rust"));
        verify(emailSenderPort).send(eq("uv2@example.com"), anyString(), contains("đã được thêm vào hồ sơ"));
    }

    @Test
    void khongThemLanNuaNeuHoSoDaCoKyNang() {
        when(referenceValueRepository.findByTypeAndNameIgnoreCase("SKILL", "Rust"))
                .thenReturn(Optional.of(ReferenceValue.restore(40L, "SKILL", "Rust")));
        when(candidateSkillRepository.findByCandidateId(101L)).thenReturn(List.of(
                CandidateSkill.builder().candidateId(101L).skillId(40L).build()));
        when(candidateSkillRepository.findByCandidateId(102L)).thenReturn(List.of());

        service.approveSuggestion(ADMIN_ID, 5L);

        verify(referenceValueRepository, never()).save(any());
        verify(candidateSkillRepository, times(1)).save(any());
    }

    @Test
    void loiGuiEmailKhongLamHongKetQuaDuyet() {
        when(referenceValueRepository.findByTypeAndNameIgnoreCase("SKILL", "Rust"))
                .thenReturn(Optional.of(ReferenceValue.restore(40L, "SKILL", "Rust")));
        doThrow(new EmailDeliveryException("SMTP down", null))
                .when(emailSenderPort).send(anyString(), anyString(), anyString());

        var response = service.approveSuggestion(ADMIN_ID, 5L);

        assertThat(response.getStatus()).isEqualTo(SuggestionStatus.APPROVED);
        verify(emailSenderPort, times(2)).send(anyString(), anyString(), anyString());
    }

    @Test
    void duyetLaiDeXuatDaXuLyBiTuChoi() {
        suggestion.reject(ADMIN_ID, "Trùng");

        assertThatThrownBy(() -> service.approveSuggestion(ADMIN_ID, 5L))
                .isInstanceOf(IllegalStateException.class);
        verify(candidateSkillRepository, never()).save(any());
    }

    @Test
    void tuChoiBatBuocCoLyDoVaBaoChoNguoiDeXuat() {
        assertThatThrownBy(() -> service.rejectSuggestion(ADMIN_ID, 5L, "  "))
                .isInstanceOf(IllegalArgumentException.class);

        service.rejectSuggestion(ADMIN_ID, 5L, "Viết sai chính tả");

        assertThat(suggestion.getStatus()).isEqualTo(SuggestionStatus.REJECTED);
        verify(emailSenderPort).send(eq("uv1@example.com"), anyString(), contains("Viết sai chính tả"));
        verify(emailSenderPort).send(eq("uv2@example.com"), anyString(), contains("Viết sai chính tả"));
        verify(candidateSkillRepository, never()).save(any());
    }
}
