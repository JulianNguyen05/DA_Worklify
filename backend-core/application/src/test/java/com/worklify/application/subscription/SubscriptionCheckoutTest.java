package com.worklify.application.subscription;

import com.worklify.application.common.exception.ResourceNotFoundException;
import com.worklify.application.subscription.port.PaymentGatewayPort;
import com.worklify.application.subscription.service.impl.SubscriptionServiceImpl;
import com.worklify.domain.auth.model.Role;
import com.worklify.domain.auth.model.User;
import com.worklify.domain.auth.repository.UserRepository;
import com.worklify.domain.candidate.repository.CandidateProfileRepository;
import com.worklify.domain.candidate.repository.CvDocumentRepository;
import com.worklify.domain.employer.repository.CompanyProfileRepository;
import com.worklify.domain.job.repository.JobPostingRepository;
import com.worklify.domain.subscription.model.PaymentStatus;
import com.worklify.domain.subscription.model.PaymentTransaction;
import com.worklify.domain.subscription.model.PlanTier;
import com.worklify.domain.subscription.model.Subscription;
import com.worklify.domain.subscription.repository.PaymentTransactionRepository;
import com.worklify.domain.subscription.repository.SubscriptionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class SubscriptionCheckoutTest {

    private final UserRepository users = mock(UserRepository.class);
    private final SubscriptionRepository subs = mock(SubscriptionRepository.class);
    private final PaymentTransactionRepository txs = mock(PaymentTransactionRepository.class);
    private final PaymentGatewayPort gateway = mock(PaymentGatewayPort.class);
    private final SubscriptionServiceImpl service = new SubscriptionServiceImpl(users, subs, txs, gateway,
            new PlanGuard(subs, mock(com.worklify.domain.subscription.repository.FeatureUsageRepository.class)),
            mock(CandidateProfileRepository.class), mock(CvDocumentRepository.class),
            mock(CompanyProfileRepository.class), mock(JobPostingRepository.class),
            mock(com.worklify.domain.admin.repository.SystemLogRepository.class));

    private PaymentTransaction pending;

    @BeforeEach
    void setUp() {
        User lan = mock(User.class);
        when(lan.getId()).thenReturn(7L);
        when(lan.getRole()).thenReturn(Role.CANDIDATE);
        when(users.findByEmail("lan@x.test")).thenReturn(Optional.of(lan));
        when(gateway.providerName()).thenReturn("SIMULATED");
        when(gateway.charge(any())).thenReturn("SIM-OK");
        when(txs.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(subs.save(any())).thenAnswer(inv -> inv.getArgument(0));
        pending = PaymentTransaction.restore(11L, 7L, PlanTier.PRO, 3, 132_000, PaymentStatus.PENDING,
                "SIMULATED", null, LocalDateTime.now(), null);
        when(txs.findById(11L)).thenReturn(Optional.of(pending));
    }

    @Test
    void checkoutUsesCatalogPriceNotClientInput() {
        when(subs.findByUserId(7L)).thenReturn(Optional.empty());
        var res = service.checkout("lan@x.test", "pro", 3);
        assertThat(res.getAmount()).isEqualTo(132_000);
        assertThat(res.getStatus()).isEqualTo("PENDING");
    }

    @Test
    void payActivatesPlanOnceEvenIfCalledTwice() {
        when(subs.findByUserId(7L)).thenReturn(Optional.empty());
        var first = service.confirmPayment("lan@x.test", 11L);
        assertThat(first.getStatus()).isEqualTo("PAID");
        ArgumentCaptor<Subscription> saved = ArgumentCaptor.forClass(Subscription.class);
        verify(subs).save(saved.capture());
        assertThat(saved.getValue().effectiveTier(LocalDateTime.now())).isEqualTo(PlanTier.PRO);

        var second = service.confirmPayment("lan@x.test", 11L);
        assertThat(second.getStatus()).isEqualTo("PAID");
        verify(gateway, times(1)).charge(any());
        verify(subs, times(1)).save(any());
    }

    @Test
    void cannotPayOthersTransaction() {
        PaymentTransaction others = PaymentTransaction.restore(12L, 99L, PlanTier.PRO, 1, 49_000, PaymentStatus.PENDING,
                "SIMULATED", null, LocalDateTime.now(), null);
        when(txs.findById(12L)).thenReturn(Optional.of(others));
        assertThatThrownBy(() -> service.confirmPayment("lan@x.test", 12L)).isInstanceOf(ResourceNotFoundException.class);
        verify(gateway, never()).charge(any());
    }

    @Test
    void khoaTaiKhoanTruocKhiDocDuLieuThanhToan() {
        when(subs.findByUserId(7L)).thenReturn(Optional.empty());
        service.confirmPayment("lan@x.test", 11L);
        // Khoá phải là truy vấn đầu tiên, nếu không các lần trả tiền cùng lúc đọc số liệu cũ và mất tháng đã mua
        var order = inOrder(users, txs, subs);
        order.verify(users).lockByEmail("lan@x.test");
        order.verify(users).findByEmail("lan@x.test");
        order.verify(txs).findById(11L);
        order.verify(subs).findByUserId(7L);
    }
}
