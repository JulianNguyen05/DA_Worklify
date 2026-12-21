package com.worklify.domain.chat.model;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Một tin nhắn trong cuộc trò chuyện. Câu trả lời tìm việc lưu kèm id các tin tuyển dụng đã gợi ý
 * (không chép nội dung tin), khi xem lại lịch sử thì tra lại tin theo id.
 */
@Getter
@Builder
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class ChatMessage {

    public static final int MAX_USER_LENGTH = 1000;

    private Long id;
    private Long conversationId;
    private ChatSender sender;
    private String content;
    private List<Long> jobIds;
    private LocalDateTime createdAt;

    public static ChatMessage fromUser(Long conversationId, String content) {
        String text = content == null ? "" : content.strip();
        if (text.isEmpty()) {
            throw new IllegalArgumentException("Câu hỏi không được để trống.");
        }
        if (text.length() > MAX_USER_LENGTH) {
            throw new IllegalArgumentException("Câu hỏi tối đa " + MAX_USER_LENGTH + " ký tự.");
        }
        return ChatMessage.builder()
                .conversationId(conversationId)
                .sender(ChatSender.USER)
                .content(text)
                .jobIds(List.of())
                .createdAt(LocalDateTime.now())
                .build();
    }

    public static ChatMessage fromAssistant(Long conversationId, String content, List<Long> jobIds) {
        return ChatMessage.builder()
                .conversationId(conversationId)
                .sender(ChatSender.ASSISTANT)
                .content(content == null ? "" : content.strip())
                .jobIds(jobIds == null ? List.of() : List.copyOf(jobIds))
                // Sau câu hỏi của người dùng (lưu cùng lúc) để thứ tự hiển thị luôn đúng
                .createdAt(LocalDateTime.now().plusNanos(1_000))
                .build();
    }
}
