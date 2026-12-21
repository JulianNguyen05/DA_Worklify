package com.worklify.infrastructure.persistence.mapper;

import com.worklify.domain.chat.model.ChatConversation;
import com.worklify.domain.chat.model.ChatMessage;
import com.worklify.infrastructure.persistence.entity.ChatConversationJpaEntity;
import com.worklify.infrastructure.persistence.entity.ChatMessageJpaEntity;
import org.mapstruct.Mapper;
import org.mapstruct.ReportingPolicy;

import java.util.Arrays;
import java.util.List;
import java.util.stream.Collectors;

@Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface ChatEntityMapper {
    ChatConversationJpaEntity toEntity(ChatConversation conversation);

    ChatConversation toDomain(ChatConversationJpaEntity entity);

    ChatMessageJpaEntity toEntity(ChatMessage message);

    ChatMessage toDomain(ChatMessageJpaEntity entity);

    default String joinIds(List<Long> ids) {
        if (ids == null || ids.isEmpty()) {
            return null;
        }
        return ids.stream().map(String::valueOf).collect(Collectors.joining(","));
    }

    default List<Long> splitIds(String ids) {
        if (ids == null || ids.isBlank()) {
            return List.of();
        }
        return Arrays.stream(ids.split(","))
                .map(String::trim)
                .filter(s -> s.matches("\\d+"))
                .map(Long::valueOf)
                .toList();
    }
}
