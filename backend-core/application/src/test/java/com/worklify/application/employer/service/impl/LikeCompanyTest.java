package com.worklify.application.employer.service.impl;

import com.worklify.application.common.exception.ResourceNotFoundException;
import com.worklify.application.common.port.FileStoragePort;
import com.worklify.domain.auth.repository.UserRepository;
import com.worklify.domain.employer.model.CompanyProfile;
import com.worklify.domain.employer.model.VerificationStatus;
import com.worklify.domain.employer.repository.CompanyLikeRepository;
import com.worklify.domain.employer.repository.CompanyProfileRepository;
import com.worklify.domain.job.repository.JobPostingRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Thích công ty: chỉ công ty tồn tại và đang hiện công khai; bỏ thích luôn được. */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class LikeCompanyTest {

    @Mock UserRepository userRepository;
    @Mock CompanyProfileRepository companyProfileRepository;
    @Mock FileStoragePort fileStoragePort;
    @Mock CompanyLikeRepository companyLikeRepository;
    @Mock JobPostingRepository jobPostingRepository;
    @InjectMocks EmployerServiceImpl service;

    private void company(VerificationStatus status) {
        when(companyProfileRepository.findById(10L)).thenReturn(Optional.of(CompanyProfile.builder()
                .id(10L).userId(1L).companyName("C").verificationStatus(status).build()));
    }

    @Test
    void thichCongTyDaDuyet() {
        company(VerificationStatus.APPROVED);
        service.toggleLikeCompany(7L, 10L);
        verify(companyLikeRepository).addLike(7L, 10L);
    }

    @Test
    void congTyKhongTonTaiTra404VaKhongGhiDongRac() {
        when(companyProfileRepository.findById(999L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.toggleLikeCompany(7L, 999L)).isInstanceOf(ResourceNotFoundException.class);
        verify(companyLikeRepository, never()).addLike(anyLong(), anyLong());
    }

    @Test
    void congTyChuaDuyetHoacBiAnKhongThichDuoc() {
        company(VerificationStatus.PENDING);
        assertThatThrownBy(() -> service.toggleLikeCompany(7L, 10L)).isInstanceOf(ResourceNotFoundException.class);

        company(VerificationStatus.APPROVED);
        when(companyProfileRepository.isHiddenFromPublic(10L)).thenReturn(true);
        assertThatThrownBy(() -> service.toggleLikeCompany(7L, 10L)).isInstanceOf(ResourceNotFoundException.class);
        verify(companyLikeRepository, never()).addLike(anyLong(), anyLong());
    }

    @Test
    void boThichLuonDuocKeCaKhiCongTyBiAn() {
        when(companyLikeRepository.isLikedByUser(7L, 10L)).thenReturn(true);
        when(companyProfileRepository.isHiddenFromPublic(10L)).thenReturn(true);
        service.toggleLikeCompany(7L, 10L);
        verify(companyLikeRepository).removeLike(7L, 10L);
    }
}
