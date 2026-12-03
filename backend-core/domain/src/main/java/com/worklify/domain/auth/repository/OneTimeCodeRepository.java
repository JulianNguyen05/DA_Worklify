package com.worklify.domain.auth.repository;

import com.worklify.domain.auth.model.OneTimeCode;
import com.worklify.domain.auth.model.OneTimeCodePurpose;

import java.time.LocalDateTime;
import java.util.Optional;

public interface OneTimeCodeRepository {
    OneTimeCode save(OneTimeCode code);

    Optional<OneTimeCode> findByTokenHashAndPurpose(String tokenHash, OneTimeCodePurpose purpose);

    /** Vô hiệu mọi mã còn dùng được của người dùng cho mục đích này (khi phát mã mới, hoặc sau khi đổi mật khẩu). */
    void invalidateActive(Long userId, OneTimeCodePurpose purpose, LocalDateTime now);
}
