package com.worklify.application.admin.service.impl;

import com.worklify.application.referencedata.ReferenceValueType;
import com.worklify.domain.admin.repository.SystemLogRepository;
import com.worklify.domain.candidate.model.CandidateSkill;
import com.worklify.domain.candidate.repository.CandidateSkillRepository;
import com.worklify.domain.referencedata.model.ReferenceValue;
import com.worklify.domain.referencedata.model.ReferenceValueSuggestion;
import com.worklify.domain.referencedata.model.SuggestionStatus;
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
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/** Admin hậu kiểm kỹ năng ứng viên đã tự thêm: duyệt = giữ, từ chối = gộp hoặc gỡ. */
@ExtendWith(MockitoExtension.class)
class SkillReviewTest {

    private static final long ADMIN_ID = 1L;
    private static final long NEW_SKILL = 99L;
    private static final long JAVA = 5L;

    @Mock ReferenceValueRepository referenceValueRepository;
    @Mock ReferenceValueSuggestionRepository referenceValueSuggestionRepository;
    @Mock CandidateSkillRepository candidateSkillRepository;
    @Mock SystemLogRepository systemLogRepository;
    @InjectMocks AdminServiceImpl service;

    private ReferenceValueSuggestion suggestion;

    @BeforeEach
    void setUp() {
        suggestion = ReferenceValueSuggestion.recordAddedByCandidate(ReferenceValueType.SKILL, "Jav", 7L, NEW_SKILL);
        when(referenceValueSuggestionRepository.findById(10L)).thenReturn(Optional.of(suggestion));
        when(referenceValueSuggestionRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void approvingKeepsTheValueWithoutCreatingAnother() {
        service.approveSuggestion(ADMIN_ID, 10L);

        assertThat(suggestion.getStatus()).isEqualTo(SuggestionStatus.APPROVED);
        verify(referenceValueRepository, never()).save(any());
        verify(referenceValueRepository, never()).deleteById(any());
    }

    @Test
    void rejectingWithReplacementMovesProfilesThenDeletesValue() {
        when(referenceValueRepository.findById(NEW_SKILL))
                .thenReturn(Optional.of(ReferenceValue.restore(NEW_SKILL, ReferenceValueType.SKILL, "Jav")));
        when(referenceValueRepository.findById(JAVA))
                .thenReturn(Optional.of(ReferenceValue.restore(JAVA, ReferenceValueType.SKILL, "Java")));
        CandidateSkill a = CandidateSkill.builder().candidateId(100L).skillId(NEW_SKILL)
                .level("Chuyên gia").displayOrder(2).yearsOfEx(0).build();
        CandidateSkill b = CandidateSkill.builder().candidateId(200L).skillId(NEW_SKILL)
                .level("Cơ bản").displayOrder(0).yearsOfEx(0).build();
        when(candidateSkillRepository.findBySkillId(NEW_SKILL)).thenReturn(List.of(a, b));
        when(candidateSkillRepository.findByCandidateIdAndSkillId(100L, JAVA)).thenReturn(Optional.empty());
        // Hồ sơ 200 đã có Java sẵn: chỉ bỏ dòng cũ
        when(candidateSkillRepository.findByCandidateIdAndSkillId(200L, JAVA))
                .thenReturn(Optional.of(new CandidateSkill(200L, JAVA)));

        service.rejectSuggestion(ADMIN_ID, 10L, "Viết sai", JAVA);

        verify(candidateSkillRepository).deleteByCandidateIdAndSkillId(100L, NEW_SKILL);
        verify(candidateSkillRepository).deleteByCandidateIdAndSkillId(200L, NEW_SKILL);
        ArgumentCaptor<CandidateSkill> saved = ArgumentCaptor.forClass(CandidateSkill.class);
        verify(candidateSkillRepository, times(1)).save(saved.capture());
        assertThat(saved.getValue().getCandidateId()).isEqualTo(100L);
        assertThat(saved.getValue().getSkillId()).isEqualTo(JAVA);
        assertThat(saved.getValue().getLevel()).isEqualTo("Chuyên gia");
        assertThat(saved.getValue().getDisplayOrder()).isEqualTo(2);
        verify(referenceValueRepository).deleteById(NEW_SKILL);
        assertThat(suggestion.getStatus()).isEqualTo(SuggestionStatus.REJECTED);
    }

    @Test
    void rejectingWithoutReplacementRemovesSkillFromProfiles() {
        when(referenceValueRepository.findById(NEW_SKILL))
                .thenReturn(Optional.of(ReferenceValue.restore(NEW_SKILL, ReferenceValueType.SKILL, "Jav")));
        when(candidateSkillRepository.findBySkillId(NEW_SKILL)).thenReturn(List.of(new CandidateSkill(100L, NEW_SKILL)));

        service.rejectSuggestion(ADMIN_ID, 10L, "Không phù hợp", null);

        verify(candidateSkillRepository).deleteByCandidateIdAndSkillId(100L, NEW_SKILL);
        verify(candidateSkillRepository, never()).save(any());
        verify(referenceValueRepository).deleteById(NEW_SKILL);
    }
}
