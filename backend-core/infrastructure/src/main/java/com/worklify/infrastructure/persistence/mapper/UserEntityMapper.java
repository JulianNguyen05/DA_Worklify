package com.worklify.infrastructure.persistence.mapper;

import com.worklify.domain.auth.model.User;
import com.worklify.domain.common.valueobject.EmailAddress;
import com.worklify.domain.common.valueobject.PhoneNumber;
import com.worklify.infrastructure.persistence.entity.UserJpaEntity;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.ReportingPolicy;

/**
 * [ĐÃ SỬA] Loại bỏ @Component thừa. @Mapper(componentModel = "spring") là đủ.
 */
@Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface UserEntityMapper {

    // Chiều ghi: getter Lombok của domain là isMfaEnabled() → property "mfaEnabled", khớp entity
    @Mapping(source = "passwordHash", target = "password")
    UserJpaEntity toEntity(User user);

    // Chiều đọc: builder của domain tên là isMfaEnabled(...), không khớp "mfaEnabled" của entity.
    // Thiếu dòng này cờ MFA luôn bị đọc thành false (bật xong đăng nhập vẫn không hỏi mã),
    // và unmappedTargetPolicy = IGNORE nên MapStruct không báo lỗi lúc build.
    @Mapping(source = "password", target = "passwordHash")
    @Mapping(source = "mfaEnabled", target = "isMfaEnabled")
    User toDomain(UserJpaEntity entity);

    default String mapEmail(EmailAddress emailAddress) {
        return emailAddress != null ? emailAddress.value() : null;
    }

    default EmailAddress mapEmailString(String email) {
        return email != null ? new EmailAddress(email) : null;
    }

    default String mapPhone(PhoneNumber phoneNumber) {
        return phoneNumber != null ? phoneNumber.value() : null;
    }

    default PhoneNumber mapPhoneString(String phone) {
        return phone != null && !phone.isBlank() ? new PhoneNumber(phone) : null;
    }
}