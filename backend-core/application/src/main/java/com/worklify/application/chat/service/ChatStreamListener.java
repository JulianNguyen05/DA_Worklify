package com.worklify.application.chat.service;

import com.worklify.application.chat.dto.ChatJobCard;

import java.util.List;

/**
 * Nhận từng bước của một lượt chat để đẩy ra client (SSE). Lỗi xảy ra trước {@link #onStart} được ném
 * thành ngoại lệ bình thường (HTTP 4xx/5xx); sau {@link #onStart} thì báo qua {@link #onError}.
 */
public interface ChatStreamListener {

    /** Đã kiểm tra quyền/hạn mức và tra xong tin tuyển dụng; LLM bắt đầu viết. */
    void onStart(Long conversationId, String title, List<ChatJobCard> jobs);

    void onDelta(String text);

    void onDone(Long messageId);

    void onError(String message);
}
