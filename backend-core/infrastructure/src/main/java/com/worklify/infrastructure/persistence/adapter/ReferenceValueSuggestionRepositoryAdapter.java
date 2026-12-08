package com.worklify.infrastructure.persistence.adapter;

import com.worklify.domain.referencedata.model.ReferenceValueSuggestion;
import com.worklify.domain.referencedata.model.SuggestionRequester;
import com.worklify.domain.referencedata.model.SuggestionStatus;
import com.worklify.domain.referencedata.model.SuggestionType;
import com.worklify.domain.referencedata.repository.ReferenceValueSuggestionRepository;
import com.worklify.infrastructure.persistence.entity.ReferenceValueSuggestionRequesterJpaEntity;
import com.worklify.infrastructure.persistence.mapper.ReferenceDataEntityMapper;
import com.worklify.infrastructure.persistence.repository.ReferenceValueSuggestionJpaRepository;
import com.worklify.infrastructure.persistence.repository.ReferenceValueSuggestionRequesterJpaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Component
@RequiredArgsConstructor
public class ReferenceValueSuggestionRepositoryAdapter implements ReferenceValueSuggestionRepository {

    private final ReferenceValueSuggestionJpaRepository jpaRepository;
    private final ReferenceValueSuggestionRequesterJpaRepository requesterJpaRepository;
    private final ReferenceDataEntityMapper mapper;

    @Override
    public ReferenceValueSuggestion save(ReferenceValueSuggestion suggestion) {
        return mapper.toDomain(jpaRepository.save(mapper.toEntity(suggestion)));
    }

    @Override
    public Optional<ReferenceValueSuggestion> findById(Long id) {
        return jpaRepository.findById(id).map(mapper::toDomain);
    }

    @Override
    public List<ReferenceValueSuggestion> findByStatus(SuggestionStatus status) {
        return jpaRepository.findByStatus(status).stream()
                .map(mapper::toDomain)
                .collect(Collectors.toList());
    }

    @Override
    public List<ReferenceValueSuggestion> findByType(String type) {
        return jpaRepository.findByType(type).stream()
                .map(mapper::toDomain)
                .collect(Collectors.toList());
    }

    @Override
    public List<ReferenceValueSuggestion> findByRequestedByUserId(Long userId) {
        return jpaRepository.findAllForRequester(userId).stream()
                .map(mapper::toDomain)
                .collect(Collectors.toList());
    }

    @Override
    public Optional<ReferenceValueSuggestion> findPendingCreate(String type, String name) {
        if (type == null || name == null) return Optional.empty();
        return jpaRepository.findMatching(SuggestionStatus.PENDING, SuggestionType.CREATE, type.trim(), name.trim())
                .stream().findFirst().map(mapper::toDomain);
    }

    @Override
    public void addRequester(SuggestionRequester requester) {
        ReferenceValueSuggestionRequesterJpaEntity entity = requesterJpaRepository
                .findBySuggestionIdAndUserId(requester.getSuggestionId(), requester.getUserId())
                .orElseGet(() -> ReferenceValueSuggestionRequesterJpaEntity.builder()
                        .suggestionId(requester.getSuggestionId())
                        .userId(requester.getUserId())
                        .createdAt(requester.getCreatedAt())
                        .build());
        if (requester.getLevel() != null) {
            entity.setLevel(requester.getLevel());
        }
        requesterJpaRepository.save(entity);
    }

    @Override
    public List<SuggestionRequester> findRequesters(Long suggestionId) {
        return requesterJpaRepository.findBySuggestionIdOrderByCreatedAtAsc(suggestionId).stream()
                .map(e -> SuggestionRequester.restore(e.getSuggestionId(), e.getUserId(), e.getLevel(), e.getCreatedAt()))
                .collect(Collectors.toList());
    }
}
