package com.worklify.domain.subscription.repository;

import com.worklify.domain.subscription.model.PaymentTransaction;

import java.util.List;
import java.util.Optional;

public interface PaymentTransactionRepository {
    PaymentTransaction save(PaymentTransaction transaction);
    Optional<PaymentTransaction> findById(Long id);
    /** Giao dịch của một người, mới nhất trước. */
    List<PaymentTransaction> findByUserId(Long userId, int limit);
}
