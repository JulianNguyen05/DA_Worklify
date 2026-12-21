package com.worklify.application.chat.port;

import com.worklify.application.chat.dto.ChatAnalysis;
import com.worklify.application.chat.dto.ChatReplyRequest;

import java.util.function.Consumer;

/** Chatbot ở backend-ml. Lỗi gọi dịch vụ ném {@link com.worklify.application.common.exception.AiServiceException}. */
public interface ChatAgentPort {

    /** Đọc ý định + bộ lọc tìm việc của câu hỏi (nhanh, không dùng LLM). */
    ChatAnalysis analyze(String message, String role);

    /**
     * LLM viết câu trả lời; mỗi đoạn chữ nhận được gọi {@code onDelta} ngay (chạy đồng bộ tới khi xong).
     * Ngoại lệ ném từ {@code onDelta} (vd người dùng đóng kết nối) làm dừng stream và được ném lại nguyên vẹn.
     */
    void streamReply(ChatReplyRequest request, Consumer<String> onDelta);
}
