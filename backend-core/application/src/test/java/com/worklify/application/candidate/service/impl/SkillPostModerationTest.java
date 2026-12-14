package com.worklify.application.candidate.service.impl;

import com.worklify.application.candidate.dto.CandidateSkillRequest;
import com.worklify.application.candidate.dto.CandidateSkillResponse;
import com.worklify.application.referencedata.ReferenceValueType;
import com.worklify.application.referencedata.dto.SuggestionRequest;
import com.worklify.domain.candidate.model.CandidateProfile;
import com.worklify.domain.candidate.model.CandidateSkill;
import com.worklify.domain.candidate.repository.CandidateProfileRepository;
import com.worklify.domain.candidate.repository.CandidateSkillRepository;
import com.worklify.domain.referencedata.model.ReferenceValue;
import com.worklify.domain.referencedata.model.ReferenceValueSuggestion;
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

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.*;

/** Kỹ năng mới được thêm ngay vào hồ sơ, admin hậu kiểm qua một đề xuất PENDING. */
@ExtendWith(MockitoExtension.class)
class SkillPostModerationTest {

    private static final long USER_ID = 7L;
    private static final long PROFILE_ID = 70L;

    @Mock CandidateProfileRepository candidateProfileRepository;
    @Mock CandidateSkillRepository candidateSkillRepository;
    @Mock ReferenceValueRepository referenceValueRepository;
    @Mock ReferenceValueSuggestionRepository referenceValueSuggestionRepository;
    @InjectMocks CandidateServiceImpl service;

    private static CandidateSkillRequest request(String name) {
        CandidateSkillRequest r = new CandidateSkillRequest();
        r.setSkillName(name);
        r.setLevel("Trung bình");
        return r;
    }

    @BeforeEach
    void setUp() {
        lenient().when(candidateProfileRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(CandidateProfile.builder().id(PROFILE_ID).userId(USER_ID).build()));
    }

    @Test
    void unknownSkillIsAddedRightAwayAndQueuedForReview() {
        when(referenceValueRepository.findByTypeAndNameIgnoreCase(ReferenceValueType.SKILL, "Rust"))
                .thenReturn(Optional.empty());
        when(referenceValueRepository.save(any()))
                .thenReturn(ReferenceValue.restore(99L, ReferenceValueType.SKILL, "Rust"));

        CandidateSkillResponse response = service.createSkill(USER_ID, request("  Rust "));

        assertThat(response.getSkillName()).isEqualTo("Rust");
        verify(candidateSkillRepository).save(any(CandidateSkill.class));
        ArgumentCaptor<ReferenceValueSuggestion> captor = ArgumentCaptor.forClass(ReferenceValueSuggestion.class);
        verify(referenceValueSuggestionRepository).save(captor.capture());
        ReferenceValueSuggestion s = captor.getValue();
        assertThat(s.getStatus()).isEqualTo(SuggestionStatus.PENDING);
        assertThat(s.getRequestType()).isEqualTo(SuggestionType.CREATE);
        assertThat(s.getTargetReferenceValueId()).isEqualTo(99L);
        assertThat(s.getRequestedByUserId()).isEqualTo(USER_ID);
        assertThat(s.alreadyInCatalog()).isTrue();
    }

    @Test
    void knownSkillCreatesNoSuggestion() {
        when(referenceValueRepository.findByTypeAndNameIgnoreCase(ReferenceValueType.SKILL, "Java"))
                .thenReturn(Optional.of(ReferenceValue.restore(1L, ReferenceValueType.SKILL, "Java")));

        service.createSkill(USER_ID, request("Java"));

        verify(referenceValueRepository, never()).save(any());
        verifyNoInteractions(referenceValueSuggestionRepository);
    }

    @Test
    void duplicateSkillOnSameProfileIsRefused() {
        when(referenceValueRepository.findByTypeAndNameIgnoreCase(ReferenceValueType.SKILL, "Java"))
                .thenReturn(Optional.of(ReferenceValue.restore(1L, ReferenceValueType.SKILL, "Java")));
        when(candidateSkillRepository.findByCandidateIdAndSkillId(PROFILE_ID, 1L))
                .thenReturn(Optional.of(new CandidateSkill(PROFILE_ID, 1L)));

        assertThatThrownBy(() -> service.createSkill(USER_ID, request("Java")))
                .isInstanceOf(IllegalStateException.class);
        verify(candidateSkillRepository, never()).save(any());
    }

    @Test
    void candidatesCanNoLongerSuggestSkillsOrEditsDeletes() {
        SuggestionRequest skill = new SuggestionRequest();
        skill.setType("SKILL");
        skill.setName("Rust");
        assertThatThrownBy(() -> service.suggestReferenceValue(USER_ID, skill))
                .isInstanceOf(IllegalArgumentException.class);

        SuggestionRequest edit = new SuggestionRequest();
        edit.setType("LANGUAGE");
        edit.setName("Tiếng Thái");
        edit.setRequestType("EDIT");
        edit.setTargetReferenceValueId(3L);
        assertThatThrownBy(() -> service.suggestReferenceValue(USER_ID, edit))
                .isInstanceOf(IllegalArgumentException.class);
        verifyNoInteractions(referenceValueSuggestionRepository);
    }

    @Test
    void repeatedPendingLanguageSuggestionIsRefused() {
        SuggestionRequest lang = new SuggestionRequest();
        lang.setType("LANGUAGE");
        lang.setName("Tiếng Thái");
        when(referenceValueRepository.findByTypeAndNameIgnoreCase("LANGUAGE", "Tiếng Thái")).thenReturn(Optional.empty());
        when(referenceValueSuggestionRepository.findByRequestedByUserId(USER_ID))
                .thenReturn(List.of(ReferenceValueSuggestion.createNew("LANGUAGE", "tiếng thái", USER_ID)));

        assertThatThrownBy(() -> service.suggestReferenceValue(USER_ID, lang))
                .isInstanceOf(IllegalStateException.class);
        verify(referenceValueSuggestionRepository, never()).save(any());
    }

    @Test
    void tooLongSkillNameIsRejected() {
        assertThatThrownBy(() -> service.createSkill(USER_ID, request("x".repeat(61))))
                .isInstanceOf(IllegalArgumentException.class);
        verify(referenceValueRepository, never()).save(any());
        verify(candidateSkillRepository, never()).save(any());
        verify(candidateSkillRepository, never()).findByCandidateIdAndSkillId(anyLong(), anyLong());
    }
}
