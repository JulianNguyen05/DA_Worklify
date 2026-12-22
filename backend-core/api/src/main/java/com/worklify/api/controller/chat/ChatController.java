package com.worklify.api.controller.chat;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.worklify.api.common.response.ApiResponse;
import com.worklify.application.chat.dto.ChatConversationResponse;
import com.worklify.application.chat.dto.ChatJobCard;
import com.worklify.application.chat.dto.ChatMessageRequest;
import com.worklify.application.chat.dto.ChatMessageResponse;
import com.worklify.application.chat.service.ChatService;
import com.worklify.application.chat.service.ChatStreamListener;
import com.worklify.application.common.dto.PageResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.io.PrintWriter;
import java.io.UncheckedIOException;
import java.security.Principal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Chatbot Worklify cho ứng viên và nhà tuyển dụng. Người dùng lấy từ JWT.
 *
 * POST /messages trả về text/event-stream (không bọc ApiResponse) để giao diện hiện chữ dần:
 *   event: start  data: {conversationId, title, jobs}
 *   event: delta  data: {text}          (lặp lại)
 *   event: done   data: {messageId}
 *   event: error  data: {message}
 * Lỗi trước khi bắt đầu (400/402/404/429/503) vẫn trả JSON ApiResponse như các API khác.
 * Ghi thẳng vào response trên luồng của request (không dùng SseEmitter) để không phải xử lý
 * async dispatch trong Spring Security; số lượt chạy cùng lúc đã bị ChatService giới hạn.
 */
@RestController
@RequestMapping("/api/v1/chat")
@RequiredArgsConstructor
@Tag(name = "09. Chatbot", description = "Trợ lý Worklify: hỏi đáp cách dùng web, tìm việc, lịch sử trò chuyện")
@PreAuthorize("hasAnyRole('CANDIDATE','EMPLOYER')")
public class ChatController {

    private final ChatService chatService;
    private final ObjectMapper objectMapper;

    @PostMapping(value = "/messages", produces = {MediaType.TEXT_EVENT_STREAM_VALUE, MediaType.APPLICATION_JSON_VALUE})
    @Operation(summary = "Gửi câu hỏi cho chatbot, nhận câu trả lời dạng stream (SSE); trừ 1 lượt chatbot của gói")
    public void sendMessage(@Valid @RequestBody ChatMessageRequest request, Principal principal,
                            HttpServletResponse response) {
        chatService.chat(principal.getName(), request, new SseListener(response));
    }

    @GetMapping("/conversations")
    @Operation(summary = "Lịch sử các cuộc trò chuyện của tôi (mới nhất trước)")
    public ApiResponse<PageResponse<ChatConversationResponse>> listConversations(
            @RequestParam(name = "page", defaultValue = "0") int page,
            @RequestParam(name = "size", defaultValue = "20") int size,
            Principal principal) {
        return ApiResponse.success(chatService.listConversations(principal.getName(), page, size));
    }

    @GetMapping("/conversations/{conversationId}/messages")
    @Operation(summary = "Toàn bộ tin nhắn của một cuộc trò chuyện")
    public ApiResponse<List<ChatMessageResponse>> getMessages(@PathVariable("conversationId") Long conversationId,
                                                              Principal principal) {
        return ApiResponse.success(chatService.getMessages(principal.getName(), conversationId));
    }

    @DeleteMapping("/conversations/{conversationId}")
    @Operation(summary = "Xoá một cuộc trò chuyện")
    public ApiResponse<Void> deleteConversation(@PathVariable("conversationId") Long conversationId,
                                                Principal principal) {
        chatService.deleteConversation(principal.getName(), conversationId);
        return ApiResponse.success(null, "Đã xoá cuộc trò chuyện");
    }

    /** Ghi các sự kiện SSE; header chỉ được đặt khi sự kiện đầu tiên được gửi. */
    private final class SseListener implements ChatStreamListener {
        private final HttpServletResponse response;
        private PrintWriter writer;

        SseListener(HttpServletResponse response) {
            this.response = response;
        }

        @Override
        public void onStart(Long conversationId, String title, List<ChatJobCard> jobs) {
            response.setStatus(HttpServletResponse.SC_OK);
            response.setContentType(MediaType.TEXT_EVENT_STREAM_VALUE);
            response.setCharacterEncoding("UTF-8");
            response.setHeader("Cache-Control", "no-cache");
            response.setHeader("X-Accel-Buffering", "no"); // nginx không gom buffer
            Map<String, Object> data = new LinkedHashMap<>();
            data.put("conversationId", conversationId);
            data.put("title", title);
            data.put("jobs", jobs);
            send("start", data);
        }

        @Override
        public void onDelta(String text) {
            send("delta", Map.of("text", text));
        }

        @Override
        public void onDone(Long messageId) {
            send("done", Map.of("messageId", messageId));
        }

        @Override
        public void onError(String message) {
            send("error", Map.of("message", message));
        }

        private void send(String event, Object data) {
            try {
                if (writer == null) {
                    writer = response.getWriter();
                }
                writer.write("event: " + event + "\n");
                writer.write("data: " + objectMapper.writeValueAsString(data) + "\n\n");
                writer.flush();
                // PrintWriter nuốt IOException: kiểm tra lỗi để biết client đã đóng kết nối mà dừng LLM
                if (writer.checkError()) {
                    throw new IOException("Client đã đóng kết nối");
                }
            } catch (IOException e) {
                throw new UncheckedIOException(e);
            }
        }
    }
}
