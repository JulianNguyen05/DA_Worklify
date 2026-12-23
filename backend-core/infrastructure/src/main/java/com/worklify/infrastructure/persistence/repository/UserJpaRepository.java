package com.worklify.infrastructure.persistence.repository;

import com.worklify.infrastructure.persistence.entity.UserJpaEntity;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface UserJpaRepository extends JpaRepository<UserJpaEntity, Long> {
    Optional<UserJpaEntity> findByEmail(String email);
    boolean existsByEmail(String email);

    @Query(value = "SELECT id FROM users WHERE id = :id FOR UPDATE", nativeQuery = true)
    Long lockById(@Param("id") Long id);

    @Query(value = "SELECT id FROM users WHERE email = :email FOR UPDATE", nativeQuery = true)
    Long lockByEmail(@Param("email") String email);

    long countByRole(com.worklify.domain.auth.model.Role role);

    /** kw đã ở dạng "%...%" chữ thường và đã escape ký tự đại diện (dùng ESCAPE '!'); null = không lọc. */
    @Query("""
            SELECT u FROM UserJpaEntity u
            WHERE (:role IS NULL OR u.role = :role)
              AND (:kw IS NULL
                   OR LOWER(u.email) LIKE :kw ESCAPE '!'
                   OR EXISTS (SELECT 1 FROM CandidateProfileJpaEntity c
                              WHERE c.userId = u.id AND LOWER(c.fullName) LIKE :kw ESCAPE '!')
                   OR EXISTS (SELECT 1 FROM CompanyProfileJpaEntity p
                              WHERE p.userId = u.id AND LOWER(p.companyName) LIKE :kw ESCAPE '!'))
            ORDER BY u.id DESC
            """)
    Page<UserJpaEntity> search(@Param("kw") String kw,
                               @Param("role") com.worklify.domain.auth.model.Role role,
                               Pageable pageable);
}