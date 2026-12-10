package com.worklify.infrastructure.persistence.repository;

import com.worklify.domain.employer.model.VerificationStatus;
import com.worklify.infrastructure.persistence.entity.CompanyProfileJpaEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CompanyProfileJpaRepository extends JpaRepository<CompanyProfileJpaEntity, Long> {
    Optional<CompanyProfileJpaEntity> findByUserId(Long userId);
    List<CompanyProfileJpaEntity> findByVerificationStatus(VerificationStatus status);
    org.springframework.data.domain.Page<CompanyProfileJpaEntity> findByVerificationStatus(VerificationStatus status, org.springframework.data.domain.Pageable pageable);
    long countByVerificationStatus(VerificationStatus status);
    Optional<CompanyProfileJpaEntity> findFirstByUserId(Long userId);

    @org.springframework.data.jpa.repository.Query("SELECT c FROM CompanyProfileJpaEntity c WHERE c.verificationStatus = :status " +
            "AND (:keyword IS NULL OR LOWER(c.companyName) LIKE LOWER(CONCAT('%', :keyword, '%'))) ORDER BY c.id DESC")
    org.springframework.data.domain.Page<CompanyProfileJpaEntity> searchByStatus(
            @org.springframework.data.repository.query.Param("status") VerificationStatus status,
            @org.springframework.data.repository.query.Param("keyword") String keyword,
            org.springframework.data.domain.Pageable pageable);
}