package com.worklify.infrastructure.persistence.repository;

import com.worklify.infrastructure.persistence.entity.ChatMessageJpaEntity;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ChatMessageJpaRepository extends JpaRepository<ChatMessageJpaEntity, Long> {
    List<ChatMessageJpaEntity> findByConversationIdOrderByCreatedAtAscIdAsc(Long conversationId);

    List<ChatMessageJpaEntity> findByConversationIdOrderByCreatedAtDescIdDesc(Long conversationId, Pageable pageable);

    @Modifying
    @Query("DELETE FROM ChatMessageJpaEntity m WHERE m.conversationId = :conversationId")
    void deleteByConversationId(@Param("conversationId") Long conversationId);
}
