package com.worklify.application.candidate.service.impl;

import com.worklify.application.common.port.FileStoragePort;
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

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CvDeletionTest {

    private static final long USER_ID = 7L;
    private static final long PROFILE_ID = 70L;
    private static final long CV_ID = 5L;

    @Mock CandidateProfileRepository candidateProfileRepository;
    @Mock CvDocumentRepository cvDocumentRepository;
    @Mock ApplicationRepository applicationRepository;
    @Mock FileStoragePort fileStoragePort;
    @InjectMocks CandidateServiceImpl service;

    @BeforeEach
    void setUp() {
        when(candidateProfileRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(CandidateProfile.builder().id(PROFILE_ID).userId(USER_ID).build()));
        when(cvDocumentRepository.findById(CV_ID)).thenReturn(Optional.of(CvDocument.builder()
                .id(CV_ID).candidateId(PROFILE_ID)
                .filePath("/uploads/cv/7/a.pdf").thumbnailPath("/uploads/cv_thumbnails/7/5.jpg")
                .build()));
    }

    private static Application app(ApplicationStatus status) {
        return Application.builder().id(1L).cvId(CV_ID).status(status).build();
    }

    @Test
    void refusesWhileAnApplicationUsingTheCvIsStillOpen() {
        when(applicationRepository.findByCvId(CV_ID)).thenReturn(List.of(app(ApplicationStatus.REVIEWED)));

        assertThatThrownBy(() -> service.deleteCv(USER_ID, CV_ID))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("1 đơn ứng tuyển");
        verify(cvDocumentRepository, never()).deleteById(any());
        verifyNoInteractions(fileStoragePort);
    }

    @Test
    void deletesRecordAndFilesWhenApplicationsAreFinished() {
        when(applicationRepository.findByCvId(CV_ID)).thenReturn(List.of(app(ApplicationStatus.REJECTED)));

        service.deleteCv(USER_ID, CV_ID);

        verify(cvDocumentRepository).deleteById(CV_ID);
        // Không có transaction trong unit test nên file bị xoá ngay
        verify(fileStoragePort).deleteFile("cv/7/a.pdf");
        verify(fileStoragePort).deleteFile("cv_thumbnails/7/5.jpg");
        verifyNoMoreInteractions(fileStoragePort);
    }
}
