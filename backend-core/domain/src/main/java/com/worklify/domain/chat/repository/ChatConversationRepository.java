package com.worklify.domain.chat.repository;

import com.worklify.domain.chat.model.ChatConversation;
import com.worklify.domain.common.DomainPage;
import com.worklify.domain.common.DomainPageable;

import java.util.Optional;

public interface ChatConversationRepository {
    ChatConversation save(ChatConversation conversation);

    Optional<ChatConversation> findById(Long id);

    /** Cuộc trò chuyện của người dùng, mới hoạt động trước. */
    DomainPage<ChatConversation> findByUserId(Long userId, DomainPageable pageable);

    /** Xoá cuộc trò chuyện cùng mọi tin nhắn của nó. */
    void deleteWithMessages(Long id);
}
