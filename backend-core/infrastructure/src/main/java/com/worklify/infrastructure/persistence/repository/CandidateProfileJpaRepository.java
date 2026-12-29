package com.worklify.infrastructure.persistence.repository;

import com.worklify.infrastructure.persistence.entity.CandidateProfileJpaEntity;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface CandidateProfileJpaRepository extends JpaRepository<CandidateProfileJpaEntity, Long> {
    Optional<CandidateProfileJpaEntity> findByUserId(Long userId);

    @Query("SELECT c.userId, c.fullName FROM CandidateProfileJpaEntity c WHERE c.userId IN :userIds")
    java.util.List<Object[]> findFullNamesByUserIds(@Param("userIds") java.util.Collection<Long> userIds);

    /**
     * Tìm ứng viên cho NTD: chỉ hồ sơ của tài khoản ứng viên còn hoạt động (bỏ tài khoản bị khoá, hồ sơ của
     * admin và hồ sơ không còn tài khoản), sắp theo id để phân trang ổn định.
     */
    @Query("SELECT DISTINCT c FROM CandidateProfileJpaEntity c " +
            "JOIN UserJpaEntity u ON u.id = c.userId " +
            "LEFT JOIN CandidateSkillJpaEntity cs ON c.id = cs.candidateId " +
            "LEFT JOIN ReferenceValueJpaEntity s ON cs.skillId = s.id AND s.type = 'SKILL' " +
            "WHERE u.role = com.worklify.domain.auth.model.Role.CANDIDATE " +
            "AND u.status <> com.worklify.domain.auth.model.UserStatus.BANNED " +
            "AND (:keyword IS NULL " +
            "OR LOWER(c.fullName) LIKE :keyword ESCAPE '!' " +
            "OR LOWER(c.headline) LIKE :keyword ESCAPE '!' " +
            "OR LOWER(c.summary) LIKE :keyword ESCAPE '!' " +
            "OR LOWER(s.name) LIKE :keyword ESCAPE '!') " +
            "ORDER BY c.id DESC")
    Page<CandidateProfileJpaEntity> searchCandidates(
            @Param("keyword") String keyword,
            Pageable pageable
    );

    Optional<CandidateProfileJpaEntity> findFirstByUserId(Long userId);

    java.util.List<CandidateProfileJpaEntity> findByUserIdIn(java.util.Collection<Long> userIds);
}