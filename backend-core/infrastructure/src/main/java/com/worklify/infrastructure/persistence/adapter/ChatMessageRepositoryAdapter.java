package com.worklify.infrastructure.persistence.adapter;

import com.worklify.domain.chat.model.ChatMessage;
import com.worklify.domain.chat.repository.ChatMessageRepository;
import com.worklify.infrastructure.persistence.entity.ChatMessageJpaEntity;
import com.worklify.infrastructure.persistence.mapper.ChatEntityMapper;
import com.worklify.infrastructure.persistence.repository.ChatMessageJpaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

@Component
@RequiredArgsConstructor
public class ChatMessageRepositoryAdapter implements ChatMessageRepository {

    private final ChatMessageJpaRepository jpaRepository;
    private final ChatEntityMapper mapper;

    @Override
    @Transactional
    public List<ChatMessage> saveAll(List<ChatMessage> messages) {
        List<ChatMessageJpaEntity> entities = messages.stream().map(mapper::toEntity).toList();
        return jpaRepository.saveAll(entities).stream().map(mapper::toDomain).toList();
    }

    @Override
    public List<ChatMessage> findByConversationId(Long conversationId) {
        return jpaRepository.findByConversationIdOrderByCreatedAtAscIdAsc(conversationId).stream()
                .map(mapper::toDomain).toList();
    }

    @Override
    public List<ChatMessage> findRecent(Long conversationId, int limit) {
        List<ChatMessage> newestFirst = new ArrayList<>(jpaRepository
                .findByConversationIdOrderByCreatedAtDescIdDesc(conversationId, PageRequest.of(0, Math.max(limit, 1)))
                .stream().map(mapper::toDomain).toList());
        Collections.reverse(newestFirst);
        return newestFirst;
    }
}
