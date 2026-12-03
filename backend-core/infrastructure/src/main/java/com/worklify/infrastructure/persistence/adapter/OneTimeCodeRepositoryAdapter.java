package com.worklify.infrastructure.persistence.adapter;

import com.worklify.domain.auth.model.OneTimeCode;
import com.worklify.domain.auth.model.OneTimeCodePurpose;
import com.worklify.domain.auth.repository.OneTimeCodeRepository;
import com.worklify.infrastructure.persistence.entity.OneTimeCodeJpaEntity;
import com.worklify.infrastructure.persistence.repository.OneTimeCodeJpaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.Optional;

@Component
@RequiredArgsConstructor
public class OneTimeCodeRepositoryAdapter implements OneTimeCodeRepository {

    private final OneTimeCodeJpaRepository jpaRepository;

    @Override
    public OneTimeCode save(OneTimeCode code) {
        return toDomain(jpaRepository.save(toEntity(code)));
    }

    @Override
    public Optional<OneTimeCode> findByTokenHashAndPurpose(String tokenHash, OneTimeCodePurpose purpose) {
        return jpaRepository.findByTokenHashAndPurpose(tokenHash, purpose).map(this::toDomain);
    }

    @Override
    public void invalidateActive(Long userId, OneTimeCodePurpose purpose, LocalDateTime now) {
        jpaRepository.invalidateActive(userId, purpose, now);
    }

    private OneTimeCodeJpaEntity toEntity(OneTimeCode c) {
        return OneTimeCodeJpaEntity.builder()
                .id(c.getId())
                .userId(c.getUserId())
                .purpose(c.getPurpose())
                .tokenHash(c.getTokenHash())
                .codeHash(c.getCodeHash())
                .expiresAt(c.getExpiresAt())
                .usedAt(c.getUsedAt())
                .failedAttempts(c.getFailedAttempts())
                .createdAt(c.getCreatedAt())
                .build();
    }

    private OneTimeCode toDomain(OneTimeCodeJpaEntity e) {
        return OneTimeCode.builder()
                .id(e.getId())
                .userId(e.getUserId())
                .purpose(e.getPurpose())
                .tokenHash(e.getTokenHash())
                .codeHash(e.getCodeHash())
                .expiresAt(e.getExpiresAt())
                .usedAt(e.getUsedAt())
                .failedAttempts(e.getFailedAttempts())
                .createdAt(e.getCreatedAt())
                .build();
    }
}
