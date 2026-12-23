package com.worklify.infrastructure.persistence.mapper;

import com.worklify.domain.interview.model.Interview;
import com.worklify.infrastructure.persistence.entity.InterviewJpaEntity;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface InterviewEntityMapper {
    Interview toDomain(InterviewJpaEntity entity);

    InterviewJpaEntity toEntity(Interview domain);
}
