package com.worklify.infrastructure.persistence.adapter;

import com.worklify.domain.application.model.ApplicationStatus;
import com.worklify.domain.interview.model.Interview;
import com.worklify.domain.interview.repository.InterviewRepository;
import com.worklify.infrastructure.persistence.mapper.InterviewEntityMapper;
import com.worklify.infrastructure.persistence.repository.InterviewJpaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

@Component
@RequiredArgsConstructor
public class InterviewRepositoryAdapter implements InterviewRepository {
    private final InterviewJpaRepository jpaRepository;
    private final InterviewEntityMapper mapper;

    @Override
    public Interview create(Interview interview) {
        // saveAndFlush: hai người đặt lịch cùng lúc thì khoá unique báo lỗi (409) ngay tại đây
        return mapper.toDomain(jpaRepository.saveAndFlush(mapper.toEntity(interview)));
    }

    @Override
    public Optional<Interview> findByApplicationId(Long applicationId) {
        return jpaRepository.findByApplicationId(applicationId).map(mapper::toDomain);
    }

    @Override
    public Map<Long, Interview> findAllByApplicationIds(Collection<Long> applicationIds) {
        if (applicationIds.isEmpty()) return Map.of();
        return jpaRepository.findByApplicationIdIn(applicationIds).stream().map(mapper::toDomain)
                .collect(Collectors.toMap(Interview::getApplicationId, i -> i));
    }

    @Override
    public boolean updateSchedule(Interview interview, int expectedRevision) {
        return jpaRepository.updateSchedule(mapper.toEntity(interview), expectedRevision) == 1;
    }

    @Override
    public boolean updateResponse(Interview interview, int expectedRevision) {
        boolean updated = jpaRepository.updateResponse(interview.getId(), expectedRevision, interview.getRevision(),
                interview.getStatus(), interview.getCandidateMessage(), interview.getRespondedAt()) == 1;
        if (updated && interview.getRemindAt() == null) {
            jpaRepository.clearReminder(interview.getId());
        }
        return updated;
    }

    @Override
    public List<Long> findApplicationIdsDueForReminder(LocalDateTime now, int limit) {
        return jpaRepository.findDueForReminder(now, ApplicationStatus.INTERVIEW_SCHEDULED, PageRequest.of(0, limit));
    }

    @Override
    public boolean claimReminder(Long interviewId, LocalDateTime remindAt) {
        return jpaRepository.claimReminder(interviewId, remindAt) == 1;
    }
}
