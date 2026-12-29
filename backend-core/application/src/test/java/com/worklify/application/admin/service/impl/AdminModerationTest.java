package com.worklify.application.admin.service.impl;

import com.worklify.domain.admin.model.SystemLog;
import com.worklify.domain.admin.repository.SystemLogRepository;
import com.worklify.domain.common.valueobject.EmailAddress;
import com.worklify.domain.auth.model.User;
import com.worklify.domain.auth.repository.UserRepository;
import com.worklify.domain.candidate.repository.CandidateSkillRepository;
import com.worklify.domain.employer.model.CompanyProfile;
import com.worklify.domain.employer.model.VerificationStatus;
import com.worklify.domain.employer.repository.CompanyProfileRepository;
import com.worklify.domain.referencedata.model.ReferenceValue;
import com.worklify.domain.referencedata.repository.ReferenceValueRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Kiểm duyệt: lưu lý do, ghi đúng admin đang đăng nhập, báo email cho NTD; danh mục đang dùng thì không xoá được. */
@ExtendWith(MockitoExtension.class)
class AdminModerationTest {

    @Mock UserRepository userRepository;
    @Mock CompanyProfileRepository companyProfileRepository;
    @Mock SystemLogRepository systemLogRepository;
    @Mock com.worklify.application.common.mail.NotificationMailer notificationMailer;
    @Mock com.worklify.application.notification.service.NotificationService notificationService;
    @Mock ReferenceValueRepository referenceValueRepository;
    @Mock CandidateSkillRepository candidateSkillRepository;
    @InjectMocks AdminServiceImpl service;

    private static final Long ADMIN_ID = 7L;

    private CompanyProfile pendingCompanyOwnedBy(Long userId) {
        CompanyProfile company = CompanyProfile.createInitial(userId, "Công ty A", null, null);
        when(companyProfileRepository.findById(5L)).thenReturn(Optional.of(company));
        when(userRepository.findById(userId)).thenReturn(Optional.of(
                User.builder().id(userId).email(new EmailAddress("ntd@example.com")).build()));
        return company;
    }

    @Test
    void tuChoiCongTyLuuLyDoGhiAdminVaGuiEmail() {
        CompanyProfile company = pendingCompanyOwnedBy(3L);

        service.moderateCompany(ADMIN_ID, 5L, false, "Thiếu mã số thuế", null);

        assertThat(company.getVerificationStatus()).isEqualTo(VerificationStatus.REJECTED);
        assertThat(company.getRejectionReason()).isEqualTo("Thiếu mã số thuế");
        ArgumentCaptor<SystemLog> logCaptor = ArgumentCaptor.forClass(SystemLog.class);
        verify(systemLogRepository).save(logCaptor.capture());
        assertThat(logCaptor.getValue().getUserId()).isEqualTo(ADMIN_ID);
        verify(notificationMailer).sendAfterCommit(eq("ntd@example.com"), anyString(), contains("Thiếu mã số thuế"), anyString());
    }

    @Test
    void danhMucDemLuotDungBangMotTruyVan() {
        when(referenceValueRepository.searchByTypeAndKeyword("SKILL", "")).thenReturn(java.util.List.of(
                ReferenceValue.restore(9L, "SKILL", "Java"), ReferenceValue.restore(10L, "SKILL", "Ansible")));
        when(candidateSkillRepository.countAllBySkill()).thenReturn(java.util.Map.of(9L, 4L));

        assertThat(service.getReferenceValues("SKILL", null))
                .extracting(v -> v.getName() + "=" + v.getUsageCount()).containsExactly("Ansible=0", "Java=4");
        verify(candidateSkillRepository, never()).countBySkillId(any());
    }

    @Test
    void khongXoaKyNangDangDuocDung() {
        when(referenceValueRepository.findById(9L))
                .thenReturn(Optional.of(ReferenceValue.restore(9L, "SKILL", "Java")));
        when(candidateSkillRepository.countBySkillId(9L)).thenReturn(4L);

        assertThatThrownBy(() -> service.deleteReferenceValue(ADMIN_ID, 9L))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("4 hồ sơ");
        verify(referenceValueRepository, never()).deleteById(any());
    }
}
