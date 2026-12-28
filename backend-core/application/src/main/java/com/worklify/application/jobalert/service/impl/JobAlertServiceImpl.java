package com.worklify.application.jobalert.service.impl;

import com.worklify.application.jobalert.dto.JobAlertResponse;
import com.worklify.application.jobalert.dto.JobAlertSettingsDto;
import com.worklify.application.jobalert.service.JobAlertService;
import com.worklify.domain.employer.model.CompanyProfile;
import com.worklify.domain.employer.repository.CompanyProfileRepository;
import com.worklify.domain.job.model.JobPosting;
import com.worklify.domain.job.repository.JobPostingRepository;
import com.worklify.domain.jobalert.model.JobAlertSettings;
import com.worklify.domain.jobalert.model.JobMatchAlert;
import com.worklify.domain.jobalert.repository.JobAlertRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class JobAlertServiceImpl implements JobAlertService {

    private static final int MAX_SIZE = 20;

    private final JobAlertRepository jobAlertRepository;
    private final JobPostingRepository jobPostingRepository;
    private final CompanyProfileRepository companyProfileRepository;

    @Override
    @Transactional
    public void jobOpened(Long jobId) {
        jobAlertRepository.enqueue(jobId, LocalDateTime.now());
    }

    @Override
    @Transactional(readOnly = true)
    public List<JobAlertResponse> getMyAlerts(Long userId, int size) {
        List<JobMatchAlert> alerts = jobAlertRepository.findOpenAlerts(
                userId, LocalDateTime.now(), Math.min(Math.max(size, 1), MAX_SIZE));
        Map<Long, JobPosting> jobs = jobPostingRepository.findAllByIds(
                alerts.stream().map(JobMatchAlert::jobId).toList());
        Map<Long, CompanyProfile> companies = companyProfileRepository.findAllByIds(
                jobs.values().stream().map(JobPosting::getCompanyId).collect(Collectors.toSet()));
        return alerts.stream().filter(a -> jobs.containsKey(a.jobId())).map(a -> {
            JobPosting job = jobs.get(a.jobId());
            CompanyProfile company = companies.get(job.getCompanyId());
            return new JobAlertResponse(job.getId(), job.getTitle(),
                    company == null ? null : company.getCompanyName(), company == null ? null : company.getLogoUrl(),
                    job.getLocation(), job.getSalaryRange(), a.score(),
                    a.missingSkills() == null ? List.of() : List.of(a.missingSkills().split(", ")), a.createdAt());
        }).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public JobAlertSettingsDto getSettings(Long userId) {
        return JobAlertSettingsDto.from(jobAlertRepository.getSettings(userId));
    }

    @Override
    @Transactional
    public JobAlertSettingsDto updateSettings(Long userId, JobAlertSettingsDto dto) {
        JobAlertSettings settings = new JobAlertSettings(userId, dto.enabled(), dto.emailEnabled(), dto.minScore());
        jobAlertRepository.saveSettings(settings, LocalDateTime.now());
        return JobAlertSettingsDto.from(settings);
    }
}
