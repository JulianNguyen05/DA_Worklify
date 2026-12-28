package com.worklify.infrastructure.persistence.adapter;

import com.worklify.domain.jobalert.model.JobAlertSettings;
import com.worklify.domain.jobalert.model.JobMatchAlert;
import com.worklify.domain.jobalert.model.QueuedJob;
import com.worklify.domain.jobalert.repository.JobAlertRepository;
import com.worklify.infrastructure.persistence.entity.JobAlertSettingsJpaEntity;
import com.worklify.infrastructure.persistence.entity.JobMatchAlertJpaEntity;
import com.worklify.infrastructure.persistence.repository.JobAlertQueueJpaRepository;
import com.worklify.infrastructure.persistence.repository.JobAlertSettingsJpaRepository;
import com.worklify.infrastructure.persistence.repository.JobMatchAlertJpaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

/** Mỗi thao tác ghi tự có transaction (JobAlertProcessor cố ý không mở transaction). */
@Component
@RequiredArgsConstructor
public class JobAlertRepositoryAdapter implements JobAlertRepository {

    private final JobAlertQueueJpaRepository queue;
    private final JobMatchAlertJpaRepository alerts;
    private final JobAlertSettingsJpaRepository settings;

    @Override
    @Transactional
    public void enqueue(Long jobId, LocalDateTime now) {
        queue.enqueue(jobId, now);
    }

    @Override
    public List<Long> findDueJobIds(LocalDateTime now, int limit) {
        return queue.findDueJobIds(now, PageRequest.of(0, limit));
    }

    @Override
    @Transactional
    public Optional<QueuedJob> claim(Long jobId, LocalDateTime now, LocalDateTime leaseUntil) {
        if (queue.claim(jobId, now, leaseUntil) == 0) {
            return Optional.empty();
        }
        return queue.findById(jobId)
                .map(q -> new QueuedJob(q.getJobId(), q.getVersion(), q.getAttempts(), q.getRequestedAt()));
    }

    @Override
    @Transactional
    public void retryAt(QueuedJob job, LocalDateTime at) {
        queue.retryAt(job.jobId(), job.version(), at);
    }

    @Override
    @Transactional
    public void finish(QueuedJob job) {
        queue.finish(job.jobId(), job.version());
    }

    @Override
    public List<Long> findCandidateIdsToScore(Long jobId, Long afterUserId, int limit) {
        return alerts.findCandidateIdsToScore(jobId, afterUserId, PageRequest.of(0, limit));
    }

    @Override
    @Transactional
    public boolean saveIfAbsent(JobMatchAlert a) {
        return alerts.insertIgnore(a.userId(), a.jobId(), a.score(), a.missingSkills(), a.createdAt()) == 1;
    }

    @Override
    public Map<Long, Long> countSince(Collection<Long> userIds, LocalDateTime since) {
        if (userIds.isEmpty()) {
            return Map.of();
        }
        return alerts.countSince(userIds, since).stream()
                .collect(Collectors.toMap(row -> (Long) row[0], row -> (Long) row[1]));
    }

    @Override
    public List<JobMatchAlert> findOpenAlerts(Long userId, LocalDateTime now, int limit) {
        return alerts.findOpenAlerts(userId, now, PageRequest.of(0, limit)).stream()
                .map(JobAlertRepositoryAdapter::toDomain).toList();
    }

    @Override
    public List<Long> findUserIdsToEmail(LocalDateTime createdSince, LocalDateTime settledBefore,
                                         LocalDateTime startOfDay, int limit) {
        return alerts.findUserIdsToEmail(createdSince, settledBefore, startOfDay, PageRequest.of(0, limit));
    }

    @Override
    @Transactional
    public int markEmailed(Long userId, LocalDateTime createdSince, LocalDateTime now) {
        return alerts.markEmailed(userId, createdSince, now);
    }

    @Override
    public List<JobMatchAlert> findOpenAlertsEmailedAt(Long userId, LocalDateTime emailedAt, LocalDateTime now) {
        return alerts.findOpenAlertsEmailedAt(userId, emailedAt, now).stream()
                .map(JobAlertRepositoryAdapter::toDomain).toList();
    }

    @Override
    public JobAlertSettings getSettings(Long userId) {
        return settings.findById(userId).map(JobAlertRepositoryAdapter::toDomain)
                .orElseGet(() -> JobAlertSettings.defaults(userId));
    }

    @Override
    public Map<Long, JobAlertSettings> getSettings(Collection<Long> userIds) {
        Map<Long, JobAlertSettings> result = new HashMap<>();
        userIds.forEach(id -> result.put(id, JobAlertSettings.defaults(id)));
        settings.findAllById(userIds).forEach(s -> result.put(s.getUserId(), toDomain(s)));
        return result;
    }

    @Override
    @Transactional
    public void saveSettings(JobAlertSettings s, LocalDateTime now) {
        settings.upsert(s.userId(), s.enabled(), s.emailEnabled(), s.minScore(), now);
    }

    private static JobAlertSettings toDomain(JobAlertSettingsJpaEntity e) {
        return new JobAlertSettings(e.getUserId(), e.isEnabled(), e.isEmailEnabled(), e.getMinScore());
    }

    private static JobMatchAlert toDomain(JobMatchAlertJpaEntity e) {
        return new JobMatchAlert(e.getId(), e.getUserId(), e.getJobId(), e.getScore(), e.getMissingSkills(), e.getCreatedAt());
    }
}
