package com.worklify.application.chat.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ChatMessageResponse {
    private Long id;
    /** USER | ASSISTANT */
    private String sender;
    private String content;
    private List<ChatJobCard> jobs;
    private LocalDateTime createdAt;
}
