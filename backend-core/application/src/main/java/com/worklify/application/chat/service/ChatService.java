package com.worklify.application.chat.service;

import com.worklify.application.chat.dto.ChatConversationResponse;
import com.worklify.application.chat.dto.ChatMessageRequest;
import com.worklify.application.chat.dto.ChatMessageResponse;
import com.worklify.application.common.dto.PageResponse;

import java.util.List;

/** Chatbot cho ứng viên và nhà tuyển dụng. Người dùng xác định bằng email đăng nhập. */
public interface ChatService {

    /** Một lượt hỏi - đáp, chạy đồng bộ tới khi LLM viết xong (25-60 giây). */
    void chat(String email, ChatMessageRequest request, ChatStreamListener listener);

    PageResponse<ChatConversationResponse> listConversations(String email, int page, int size);

    List<ChatMessageResponse> getMessages(String email, Long conversationId);

    void deleteConversation(String email, Long conversationId);
}
