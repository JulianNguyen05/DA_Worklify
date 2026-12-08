package com.worklify.infrastructure.persistence.repository;

import com.worklify.infrastructure.persistence.entity.ReferenceValueSuggestionRequesterJpaEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ReferenceValueSuggestionRequesterJpaRepository
        extends JpaRepository<ReferenceValueSuggestionRequesterJpaEntity, Long> {

    List<ReferenceValueSuggestionRequesterJpaEntity> findBySuggestionIdOrderByCreatedAtAsc(Long suggestionId);

    Optional<ReferenceValueSuggestionRequesterJpaEntity> findBySuggestionIdAndUserId(Long suggestionId, Long userId);
}
