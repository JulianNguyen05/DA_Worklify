package com.worklify.infrastructure.persistence.adapter;

import com.worklify.domain.auth.model.User;
import com.worklify.domain.auth.repository.UserRepository;
import com.worklify.domain.common.DomainPage;
import com.worklify.domain.common.DomainPageable;
import com.worklify.infrastructure.persistence.adapter.util.PaginationMapper;
import com.worklify.infrastructure.persistence.entity.UserJpaEntity;
import com.worklify.infrastructure.persistence.mapper.UserEntityMapper;
import com.worklify.infrastructure.persistence.repository.UserJpaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import java.util.Optional;

@Component
@RequiredArgsConstructor
public class UserRepositoryAdapter implements UserRepository {

    private final UserJpaRepository jpaRepository;
    private final UserEntityMapper mapper;

    @Override
    public User save(User user) {
        UserJpaEntity entity = mapper.toEntity(user);
        return mapper.toDomain(jpaRepository.save(entity));
    }

    @Override
    public Optional<User> findById(Long id) {
        return jpaRepository.findById(id).map(mapper::toDomain);
    }

    @Override
    public java.util.Map<Long, User> findAllByIds(java.util.Collection<Long> ids) {
        if (ids == null || ids.isEmpty()) return java.util.Map.of();
        java.util.Map<Long, User> out = new java.util.HashMap<>();
        jpaRepository.findAllById(new java.util.HashSet<>(ids)).forEach(e -> {
            User d = mapper.toDomain(e);
            out.put(d.getId(), d);
        });
        return out;
    }

    @Override
    public Optional<User> findByEmail(String email) {
        return jpaRepository.findByEmail(email).map(mapper::toDomain);
    }

    @Override
    public boolean existsByEmail(String email) {
        return jpaRepository.existsByEmail(email);
    }

    @Override
    public void lockById(Long id) {
        jpaRepository.lockById(id);
    }

    @Override
    public void lockByEmail(String email) {
        jpaRepository.lockByEmail(email);
    }

    @Override
    public long count() {
        return jpaRepository.count();
    }

    @Override
    public DomainPage<User> findAll(DomainPageable pageable) {
        org.springframework.data.domain.Page<UserJpaEntity> page =
                jpaRepository.findAll(PaginationMapper.toSpringPageable(pageable));
        return PaginationMapper.toDomainPage(page, mapper::toDomain);
    }

    @Override
    public DomainPage<User> search(String keyword, com.worklify.domain.auth.model.Role role, DomainPageable pageable) {
        String kw = LikePatterns.contains(keyword);
        org.springframework.data.domain.Page<UserJpaEntity> page =
                jpaRepository.search(kw, role, PaginationMapper.toSpringPageable(pageable));
        return PaginationMapper.toDomainPage(page, mapper::toDomain);
    }

    @Override
    public long countByRole(com.worklify.domain.auth.model.Role role) {
        return jpaRepository.countByRole(role);
    }
}