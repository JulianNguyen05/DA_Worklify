package com.worklify.infrastructure.persistence.repository;

import com.worklify.domain.auth.model.OneTimeCodePurpose;
import com.worklify.infrastructure.persistence.entity.OneTimeCodeJpaEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.Optional;

@Repository
public interface OneTimeCodeJpaRepository extends JpaRepository<OneTimeCodeJpaEntity, Long> {

    Optional<OneTimeCodeJpaEntity> findByTokenHashAndPurpose(String tokenHash, OneTimeCodePurpose purpose);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("UPDATE OneTimeCodeJpaEntity c SET c.usedAt = :now "
            + "WHERE c.userId = :userId AND c.purpose = :purpose AND c.usedAt IS NULL")
    int invalidateActive(@Param("userId") Long userId, @Param("purpose") OneTimeCodePurpose purpose,
                         @Param("now") LocalDateTime now);
}
