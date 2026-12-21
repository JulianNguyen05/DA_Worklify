package com.worklify.infrastructure.persistence.entity;

import com.worklify.domain.chat.model.ChatSender;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "chat_messages",
        indexes = @Index(name = "idx_chat_msg_conv", columnList = "conversation_id, created_at"))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ChatMessageJpaEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "conversation_id", nullable = false)
    private Long conversationId;

    @Enumerated(EnumType.STRING)
    @Column(name = "sender", nullable = false, length = 20)
    private ChatSender sender;

    @Column(name = "content", nullable = false, columnDefinition = "TEXT")
    private String content;

    /** Id các tin tuyển dụng đã gợi ý, phân tách bằng dấu phẩy ("12,15,3"). */
    @Column(name = "job_ids", length = 255)
    private String jobIds;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
