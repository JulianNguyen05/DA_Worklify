package com.worklify.infrastructure.persistence.repository;

import com.worklify.infrastructure.persistence.entity.FeatureUsageJpaEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

public interface FeatureUsageJpaRepository extends JpaRepository<FeatureUsageJpaEntity, Long> {
    Optional<FeatureUsageJpaEntity> findByUserIdAndFeatureAndPeriod(Long userId, String feature, String period);

    // Mỗi câu lệnh chạy trong transaction riêng, ngắn (REQUIRES_NEW). Không gộp INSERT IGNORE với UPDATE
    // trong cùng transaction: INSERT IGNORE trùng khoá giữ khoá S, UPDATE sau đó cần khoá X → các request
    // đồng thời deadlock lẫn nhau (MySQL 1213).

    /** Tạo dòng đếm của kỳ nếu chưa có (unique user_id + feature + period; MySQL INSERT IGNORE). */
    @Modifying
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    @Query(value = "INSERT IGNORE INTO feature_usages (user_id, feature, period, used_count) VALUES (:userId, :feature, :period, 0)",
            nativeQuery = true)
    void ensureRow(@Param("userId") Long userId, @Param("feature") String feature, @Param("period") String period);

    /** Tăng có điều kiện trong một câu UPDATE: số dòng = 1 là giữ được lượt, 0 là đã hết. */
    @Modifying
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    @Query("UPDATE FeatureUsageJpaEntity u SET u.usedCount = u.usedCount + 1 " +
            "WHERE u.userId = :userId AND u.feature = :feature AND u.period = :period " +
            "AND (:limit < 0 OR u.usedCount < :limit)")
    int incrementIfBelow(@Param("userId") Long userId, @Param("feature") String feature,
                         @Param("period") String period, @Param("limit") int limit);

    @Modifying
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    @Query("UPDATE FeatureUsageJpaEntity u SET u.usedCount = u.usedCount - 1 " +
            "WHERE u.userId = :userId AND u.feature = :feature AND u.period = :period AND u.usedCount > 0")
    int decrement(@Param("userId") Long userId, @Param("feature") String feature, @Param("period") String period);
}
