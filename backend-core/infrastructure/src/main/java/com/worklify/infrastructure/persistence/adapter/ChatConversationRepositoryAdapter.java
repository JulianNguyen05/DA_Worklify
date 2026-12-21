package com.worklify.infrastructure.persistence.adapter;

import com.worklify.domain.chat.model.ChatConversation;
import com.worklify.domain.chat.repository.ChatConversationRepository;
import com.worklify.domain.common.DomainPage;
import com.worklify.domain.common.DomainPageable;
import com.worklify.infrastructure.persistence.adapter.util.PaginationMapper;
import com.worklify.infrastructure.persistence.mapper.ChatEntityMapper;
import com.worklify.infrastructure.persistence.repository.ChatConversationJpaRepository;
import com.worklify.infrastructure.persistence.repository.ChatMessageJpaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

@Component
@RequiredArgsConstructor
public class ChatConversationRepositoryAdapter implements ChatConversationRepository {

    private final ChatConversationJpaRepository jpaRepository;
    private final ChatMessageJpaRepository messageJpaRepository;
    private final ChatEntityMapper mapper;

    @Override
    public ChatConversation save(ChatConversation conversation) {
        return mapper.toDomain(jpaRepository.save(mapper.toEntity(conversation)));
    }

    @Override
    public Optional<ChatConversation> findById(Long id) {
        return jpaRepository.findById(id).map(mapper::toDomain);
    }

    @Override
    public DomainPage<ChatConversation> findByUserId(Long userId, DomainPageable pageable) {
        return PaginationMapper.toDomainPage(
                jpaRepository.findByUserIdOrderByUpdatedAtDescIdDesc(userId, PaginationMapper.toSpringPageable(pageable)),
                mapper::toDomain);
    }

    @Override
    @Transactional
    public void deleteWithMessages(Long id) {
        // DB tạo bằng ddl-auto không có khoá ngoại ON DELETE CASCADE, nên xoá tin nhắn trước
        messageJpaRepository.deleteByConversationId(id);
        jpaRepository.deleteById(id);
    }
}
