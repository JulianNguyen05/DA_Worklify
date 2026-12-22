package com.worklify.application.candidate.service.impl;

import com.worklify.domain.application.model.Application;
import com.worklify.domain.application.model.ApplicationStatus;
import com.worklify.domain.application.repository.ApplicationRepository;
import com.worklify.domain.candidate.model.CandidateProfile;
import com.worklify.domain.candidate.model.CvDocument;
import com.worklify.domain.candidate.repository.CandidateProfileRepository;
import com.worklify.domain.candidate.repository.CvDocumentRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Đơn ứng tuyển chỉ lưu cv_id: CV đã nộp mà sửa được thì NTD thấy nội dung khác lúc ứng tuyển
 * (kể cả đơn đã ACCEPTED). Nay CV đã nằm trong đơn thì chặn sửa (409), trình tạo CV lưu thành CV mới.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class SubmittedCvEditTest {

    private static final long USER_ID = 7L;
    private static final long PROFILE_ID = 70L;
    private static final long CV_ID = 5L;

    @Mock CandidateProfileRepository candidateProfileRepository;
    @Mock CvDocumentRepository cvDocumentRepository;
    @Mock ApplicationRepository applicationRepository;
    @InjectMocks CandidateServiceImpl service;

    @BeforeEach
    void setUp() {
        when(candidateProfileRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(CandidateProfile.builder().id(PROFILE_ID).userId(USER_ID).build()));
        when(cvDocumentRepository.findById(CV_ID)).thenReturn(Optional.of(CvDocument.builder()
                .id(CV_ID).candidateId(PROFILE_ID).rawText("{}").isGenerated(true).build()));
    }

    @Test
    void cvDaNopDonKhongSuaDuoc() {
        when(applicationRepository.findByCvId(CV_ID)).thenReturn(List.of(
                Application.builder().id(1L).cvId(CV_ID).status(ApplicationStatus.ACCEPTED).build()));

        assertThatThrownBy(() -> service.updateGeneratedCv(USER_ID, CV_ID, "{\"data\":{}}"))
                .isInstanceOf(IllegalStateException.class);
        verify(cvDocumentRepository, never()).save(any());
        assertThat(service.getCvDetail(USER_ID, CV_ID).getUsedInApplications()).isTrue();
    }

    @Test
    void cvChuaNopThiChiTietBaoChuaDung() {
        when(applicationRepository.findByCvId(CV_ID)).thenReturn(List.of());
        assertThat(service.getCvDetail(USER_ID, CV_ID).getUsedInApplications()).isFalse();
    }
}
