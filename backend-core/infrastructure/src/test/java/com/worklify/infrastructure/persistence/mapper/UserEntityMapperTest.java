package com.worklify.infrastructure.persistence.mapper;

import com.worklify.domain.auth.model.Role;
import com.worklify.domain.auth.model.User;
import com.worklify.domain.auth.model.UserStatus;
import com.worklify.infrastructure.persistence.entity.UserJpaEntity;
import org.junit.jupiter.api.Test;
import org.mapstruct.factory.Mappers;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Cờ MFA phải giữ nguyên qua cả hai chiều ghi/đọc. Field domain tên isMfaEnabled (builder isMfaEnabled(...))
 * còn entity là mfaEnabled, nên thiếu @Mapping thì chiều đọc luôn ra false mà MapStruct không báo lỗi.
 */
class UserEntityMapperTest {

    private final UserEntityMapper mapper = Mappers.getMapper(UserEntityMapper.class);

    private UserJpaEntity entity(boolean mfaEnabled) {
        return UserJpaEntity.builder()
                .id(7L)
                .email("hr@example.com")
                .password("hash")
                .role(Role.EMPLOYER)
                .status(UserStatus.ACTIVE)
                .mfaEnabled(mfaEnabled)
                .build();
    }

    @Test
    void toDomain_keepsMfaEnabled() {
        assertThat(mapper.toDomain(entity(true)).isMfaEnabled()).isTrue();
        assertThat(mapper.toDomain(entity(false)).isMfaEnabled()).isFalse();
    }

    @Test
    void enableMfa_survivesSaveAndReload() {
        User user = mapper.toDomain(entity(false));
        user.enableMfa();

        User reloaded = mapper.toDomain(mapper.toEntity(user));

        assertThat(reloaded.isMfaEnabled()).isTrue();
        assertThat(reloaded.getPasswordHash()).isEqualTo("hash");
        assertThat(reloaded.getEmail().value()).isEqualTo("hr@example.com");
    }
}
