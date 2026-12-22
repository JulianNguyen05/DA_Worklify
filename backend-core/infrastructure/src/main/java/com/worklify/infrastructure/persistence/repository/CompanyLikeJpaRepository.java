package com.worklify.infrastructure.persistence.repository;

import com.worklify.infrastructure.persistence.entity.CompanyLikeJpaEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface CompanyLikeJpaRepository extends JpaRepository<CompanyLikeJpaEntity, Long> {
    boolean existsByUserIdAndCompanyId(Long userId, Long companyId);
    void deleteByUserIdAndCompanyId(Long userId, Long companyId);
    int countByCompanyId(Long companyId);

    @org.springframework.data.jpa.repository.Query("SELECT l.companyId, COUNT(l) FROM CompanyLikeJpaEntity l " +
            "WHERE l.companyId IN :ids GROUP BY l.companyId")
    java.util.List<Object[]> countGroupByCompanyId(@org.springframework.data.repository.query.Param("ids") java.util.Collection<Long> ids);

    @org.springframework.data.jpa.repository.Query("SELECT l.companyId FROM CompanyLikeJpaEntity l WHERE l.userId = :userId AND l.companyId IN :ids")
    java.util.List<Long> findLikedCompanyIds(@org.springframework.data.repository.query.Param("userId") Long userId,
                                             @org.springframework.data.repository.query.Param("ids") java.util.Collection<Long> ids);
}