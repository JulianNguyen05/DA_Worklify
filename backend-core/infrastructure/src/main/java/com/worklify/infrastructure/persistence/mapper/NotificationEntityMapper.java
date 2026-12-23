package com.worklify.infrastructure.persistence.mapper;

import com.worklify.domain.notification.model.Notification;
import com.worklify.infrastructure.persistence.entity.NotificationJpaEntity;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface NotificationEntityMapper {
    Notification toDomain(NotificationJpaEntity entity);

    NotificationJpaEntity toEntity(Notification domain);
}
