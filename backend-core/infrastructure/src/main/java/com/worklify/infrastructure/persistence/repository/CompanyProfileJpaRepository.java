package com.worklify.infrastructure.persistence.repository;

import com.worklify.domain.employer.model.VerificationStatus;
import com.worklify.infrastructure.persistence.entity.CompanyProfileJpaEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CompanyProfileJpaRepository extends JpaRepository<CompanyProfileJpaEntity, Long> {

    @org.springframework.data.jpa.repository.Query(value = "SELECT id FROM company_profiles WHERE id = :id FOR UPDATE", nativeQuery = true)
    Long lockById(@org.springframework.data.repository.query.Param("id") Long id);

    @Query(value = "SELECT id FROM company_profiles WHERE user_id = :userId FOR UPDATE", nativeQuery = true)
    Long lockByUserId(@Param("userId") Long userId);

    Optional<CompanyProfileJpaEntity> findByUserId(Long userId);

    @Query("SELECT c.userId, c.companyName FROM CompanyProfileJpaEntity c WHERE c.userId IN :userIds")
    List<Object[]> findCompanyNamesByUserIds(@Param("userIds") java.util.Collection<Long> userIds);
    List<CompanyProfileJpaEntity> findByVerificationStatus(VerificationStatus status);
    org.springframework.data.domain.Page<CompanyProfileJpaEntity> findByVerificationStatus(VerificationStatus status, org.springframework.data.domain.Pageable pageable);
    long countByVerificationStatus(VerificationStatus status);
    Optional<CompanyProfileJpaEntity> findFirstByUserId(Long userId);

    @org.springframework.data.jpa.repository.Query("SELECT COUNT(c) > 0 FROM CompanyProfileJpaEntity c, UserJpaEntity u " +
            "WHERE c.id = :companyId AND u.id = c.userId AND u.status = com.worklify.domain.auth.model.UserStatus.BANNED")
    boolean isOwnerBanned(@org.springframework.data.repository.query.Param("companyId") Long companyId);

    @org.springframework.data.jpa.repository.Query("SELECT COUNT(c) > 0 FROM CompanyProfileJpaEntity c WHERE c.id = :companyId " +
            "AND (c.verificationStatus = com.worklify.domain.employer.model.VerificationStatus.REJECTED " +
            "OR EXISTS (SELECT 1 FROM UserJpaEntity u WHERE u.id = c.userId AND u.status = com.worklify.domain.auth.model.UserStatus.BANNED))")
    boolean isHiddenFromPublic(@org.springframework.data.repository.query.Param("companyId") Long companyId);

    @Query("SELECT c.id FROM CompanyProfileJpaEntity c WHERE c.id IN :ids " +
            "AND (c.verificationStatus = com.worklify.domain.employer.model.VerificationStatus.REJECTED " +
            "OR EXISTS (SELECT 1 FROM UserJpaEntity u WHERE u.id = c.userId AND u.status = com.worklify.domain.auth.model.UserStatus.BANNED))")
    List<Long> findHiddenFromPublic(@Param("ids") java.util.Collection<Long> ids);

    @org.springframework.data.jpa.repository.Query("SELECT c FROM CompanyProfileJpaEntity c WHERE c.verificationStatus = :status " +
            "AND (:keyword IS NULL OR LOWER(c.companyName) LIKE :keyword ESCAPE '!') " +
            "AND NOT EXISTS (SELECT 1 FROM UserJpaEntity bu WHERE bu.id = c.userId AND bu.status = com.worklify.domain.auth.model.UserStatus.BANNED) " +
            "ORDER BY c.id DESC")
    org.springframework.data.domain.Page<CompanyProfileJpaEntity> searchByStatus(
            @org.springframework.data.repository.query.Param("status") VerificationStatus status,
            @org.springframework.data.repository.query.Param("keyword") String keyword,
            org.springframework.data.domain.Pageable pageable);
}