package com.worklify.application.candidate.service.impl;

import com.worklify.application.candidate.port.CvPdfExportPort;
import com.worklify.application.common.port.FileStoragePort;
import com.worklify.domain.candidate.model.CvDocument;
import com.worklify.domain.candidate.repository.CvDocumentRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** File PDF nhà tuyển dụng mở phải là bản mới nhất của CV, kể cả khi ứng viên lưu hai lần liền nhau. */
@ExtendWith(MockitoExtension.class)
class CvDigitalPdfExportRunnerImplTest {

    @Mock CvPdfExportPort cvPdfExportPort;
    @Mock CvDocumentRepository cvDocumentRepository;
    @Mock FileStoragePort fileStoragePort;
    @InjectMocks CvDigitalPdfExportRunnerImpl runner;

    private static final byte[] OLD_PDF = {1};
    private static final byte[] NEW_PDF = {2};

    private static Optional<CvDocument> cv(String rawText) {
        return Optional.of(CvDocument.builder().id(9L).candidateId(4L).rawText(rawText).isGenerated(true).build());
    }

    @Test
    void cvDuocSuaTrongLucRenderThiKhongGhiBanCu() {
        when(cvDocumentRepository.findById(9L)).thenReturn(cv("cũ"), cv("mới"), cv("mới"), cv("mới"));
        when(cvPdfExportPort.exportDigitalPdf("cũ")).thenReturn(OLD_PDF);
        when(cvPdfExportPort.exportDigitalPdf("mới")).thenReturn(NEW_PDF);
        when(fileStoragePort.storeBytes(eq(NEW_PDF), anyString(), anyString(), anyString())).thenReturn("cv_digital_pdf/4/cv_9.pdf");
        when(cvDocumentRepository.updateDigitalPdfPath(any(), anyString())).thenReturn(true);

        runner.exportAsync(9L);

        verify(fileStoragePort, never()).storeBytes(eq(OLD_PDF), anyString(), anyString(), anyString());
        verify(cvDocumentRepository).updateDigitalPdfPath(9L, "/uploads/cv_digital_pdf/4/cv_9.pdf");
        verify(cvDocumentRepository, never()).save(any());
    }

    @Test
    void cvBiXoaNgayLucGhiThiXoaLuonFile() {
        when(cvDocumentRepository.findById(9L)).thenReturn(cv("a"));
        when(cvPdfExportPort.exportDigitalPdf("a")).thenReturn(NEW_PDF);
        when(fileStoragePort.storeBytes(any(), anyString(), anyString(), anyString())).thenReturn("cv_digital_pdf/4/cv_9.pdf");
        when(cvDocumentRepository.updateDigitalPdfPath(any(), anyString())).thenReturn(false);

        runner.exportAsync(9L);

        verify(fileStoragePort).deleteFile("cv_digital_pdf/4/cv_9.pdf");
    }
}
