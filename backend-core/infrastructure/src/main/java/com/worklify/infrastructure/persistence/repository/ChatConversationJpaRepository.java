package com.worklify.infrastructure.persistence.repository;

import com.worklify.infrastructure.persistence.entity.ChatConversationJpaEntity;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface ChatConversationJpaRepository extends JpaRepository<ChatConversationJpaEntity, Long> {
    Page<ChatConversationJpaEntity> findByUserIdOrderByUpdatedAtDescIdDesc(Long userId, Pageable pageable);
}
