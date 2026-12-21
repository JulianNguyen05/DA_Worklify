package com.worklify.domain.chat.repository;

import com.worklify.domain.chat.model.ChatMessage;

import java.util.List;

public interface ChatMessageRepository {
    List<ChatMessage> saveAll(List<ChatMessage> messages);

    /** Toàn bộ tin nhắn, cũ trước. */
    List<ChatMessage> findByConversationId(Long conversationId);

    /** {@code limit} tin nhắn gần nhất, trả về theo thứ tự cũ trước. */
    List<ChatMessage> findRecent(Long conversationId, int limit);
}
