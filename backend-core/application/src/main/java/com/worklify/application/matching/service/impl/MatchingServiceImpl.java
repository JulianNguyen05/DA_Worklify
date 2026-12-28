package com.worklify.application.matching.service.impl;

import com.worklify.application.candidate.dto.CandidateProfileFullResponse;
import com.worklify.application.candidate.dto.CandidateProfileRequest;
import com.worklify.application.candidate.dto.CandidateProfileResponse;
import com.worklify.application.candidate.dto.ExperienceRequest;
import com.worklify.application.candidate.dto.ProjectRequest;
import com.worklify.application.candidate.dto.CandidateSkillResponse;
import com.worklify.application.candidate.dto.CertificationResponse;
import com.worklify.application.candidate.dto.EducationResponse;
import com.worklify.application.candidate.dto.ExperienceResponse;
import com.worklify.application.candidate.dto.LanguageResponse;
import com.worklify.application.candidate.dto.ProjectResponse;
import com.worklify.application.candidate.service.CandidateService;
import com.worklify.application.common.exception.ForbiddenOperationException;
import com.worklify.application.common.exception.ResourceNotFoundException;
import com.worklify.application.matching.dto.ApplicationMatchResponse;
import com.worklify.application.matching.dto.ApplyCvSuggestionRequest;
import com.worklify.application.matching.dto.CvAdviceRequest;
import com.worklify.application.matching.dto.CvAdviceResponse;
import com.worklify.application.matching.dto.CvJdBatchRequest;
import com.worklify.application.matching.dto.CvSectionType;
import com.worklify.application.matching.dto.CvJdScoreRequest;
import com.worklify.application.matching.dto.CvJdScoreResponse;
import com.worklify.application.matching.dto.SkillMapResponse;
import com.worklify.application.matching.dto.SkillMapScore;
import com.worklify.application.matching.dto.SkillMapScoreRequest;
import com.worklify.application.matching.port.CvAdvicePort;
import com.worklify.application.matching.port.CvJdScoringPort;
import com.worklify.application.matching.service.MatchingService;
import com.worklify.domain.application.model.Application;
import com.worklify.domain.application.repository.ApplicationRepository;
import com.worklify.domain.auth.model.User;
import com.worklify.domain.auth.repository.UserRepository;
import com.worklify.domain.candidate.model.CvDocument;
import com.worklify.domain.candidate.repository.CvDocumentRepository;
import com.worklify.domain.common.DomainPage;
import com.worklify.domain.common.DomainPageable;
import com.worklify.domain.employer.model.CompanyProfile;
import com.worklify.domain.employer.repository.CompanyProfileRepository;
import com.worklify.domain.job.model.JobPosting;
import com.worklify.domain.job.model.JobSearchFilter;
import com.worklify.domain.job.model.JobStatus;
import com.worklify.domain.job.repository.JobPostingRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.StringJoiner;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Cố ý KHÔNG đặt @Transactional ở đây:
 * - candidateService.getFullProfile() có thể ghi (tạo bố cục hồ sơ mặc định), nên không chạy được trong
 *   transaction read-only;
 * - khi xếp hạng, lỗi đọc hồ sơ của một ứng viên được bắt lại để chấm tiếp các ứng viên khác — nếu dùng chung
 *   một transaction, lỗi đó sẽ đánh dấu rollback-only cho cả lượt;
 * - không giữ transaction database trong lúc chờ backend-ml chấm điểm.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class MatchingServiceImpl implements MatchingService {

    /**
     * Số hồ sơ tối đa chấm trong một lần xếp hạng (giới hạn thời gian chờ của backend-ml): 200 đơn mới nhất.
     * Frontend báo cho NTD khi tin có nhiều đơn hơn (ApplicationListPage, MAX_AI_RANKED).
     */
    private static final int MAX_APPLICATIONS = 200;

    /** Số tin đang mở (mới nhất trước) đưa vào bản đồ kỹ năng; chấm 100 tin dài trên CPU mất khoảng 5 giây. */
    private static final int MAX_SKILL_MAP_JOBS = 100;

    /** Khớp giới hạn số mục của backend-ml (/agent/cv-advice). */
    private static final int MAX_ADVICE_SECTIONS = 30;

    private final CandidateService candidateService;
    private final CvAdvicePort cvAdvicePort;
    private final JobPostingRepository jobPostingRepository;
    private final ApplicationRepository applicationRepository;
    private final CompanyProfileRepository companyProfileRepository;
    private final UserRepository userRepository;
    private final CvJdScoringPort cvJdScoringPort;
    private final com.worklify.application.subscription.PlanGuard planGuard;
    private final CvDocumentRepository cvDocumentRepository;

    @Override
    public CvJdScoreResponse scoreCandidateForJob(String candidateEmail, Long jobId) {
        User candidate = findUserByEmail(candidateEmail);
        JobPosting job = findPublicJob(jobId);

        CvJdScoreRequest.Cv cv = toCvInput(candidateService.getFullProfile(candidate.getId()));
        if (cv.getText().isBlank()) {
            throw new IllegalArgumentException("Hồ sơ của bạn chưa có nội dung để chấm điểm, hãy cập nhật hồ sơ trước.");
        }
        return cvJdScoringPort.score(CvJdScoreRequest.builder().cv(cv).jd(toJdInput(job)).build());
    }

    @Override
    public SkillMapResponse getSkillMap(String candidateEmail) {
        User candidate = findUserByEmail(candidateEmail);
        CvJdScoreRequest.Cv cv = toCvInput(candidateService.getFullProfile(candidate.getId()));
        if (cv.getText().isBlank()) {
            throw new IllegalArgumentException("Hồ sơ của bạn chưa có nội dung để lập bản đồ kỹ năng, hãy cập nhật hồ sơ trước.");
        }

        DomainPage<JobPosting> openJobs = jobPostingRepository.searchOpenJobs(
                new JobSearchFilter(null, null, null, null, null), LocalDateTime.now(), firstPage(MAX_SKILL_MAP_JOBS));
        List<JobPosting> jobs = openJobs.getContent();
        if (jobs.isEmpty()) {
            return SkillMapResponse.builder().totalOpenJobs(0).jobs(List.of()).build();
        }

        List<SkillMapScore> scores = cvJdScoringPort.scoreSkillMap(
                SkillMapScoreRequest.builder().cv(cv).jds(jobs.stream().map(this::toJdInput).toList()).build());
        java.util.Map<Long, CompanyProfile> companies = companyProfileRepository.findAllByIds(
                jobs.stream().map(JobPosting::getCompanyId).collect(Collectors.toSet()));

        List<SkillMapResponse.Job> rows = new ArrayList<>();
        for (int i = 0; i < jobs.size(); i++) {
            JobPosting job = jobs.get(i);
            CompanyProfile company = companies.get(job.getCompanyId());
            rows.add(SkillMapResponse.Job.builder()
                    .id(job.getId())
                    .title(job.getTitle())
                    .companyName(company == null ? null : company.getCompanyName())
                    .location(job.getLocation())
                    .salaryRange(job.getSalaryRange())
                    .workType(job.getWorkType())
                    .match(scores.get(i))
                    .build());
        }
        return SkillMapResponse.builder().totalOpenJobs(openJobs.getTotalElements()).jobs(rows).build();
    }

    @Override
    public List<ApplicationMatchResponse> rankApplicationsForJob(String employerEmail, Long jobId) {
        JobPosting job = findJob(jobId);
        User employer = findUserByEmail(employerEmail);
        assertEmployerOwnsJob(employer, job);
        planGuard.requireFeature(employer.getId(), com.worklify.application.subscription.PlanFeature.AI_RANKING);

        // Ứng viên nộp lại sau khi bị từ chối có nhiều đơn cho cùng tin: chỉ chấm đơn mới nhất (danh sách đã
        // sắp mới nhất trước, đơn đã rút không có trong danh sách)
        java.util.Set<Long> seenCandidates = new java.util.HashSet<>();
        List<Application> applications = applicationRepository.findByJobId(jobId, firstPage(MAX_APPLICATIONS)).getContent()
                .stream().filter(app -> seenCandidates.add(app.getCandidateId())).toList();
        // Hồ sơ của mọi ứng viên nạp theo lô: số truy vấn không tăng theo số đơn (trước đây ~11 truy vấn mỗi đơn)
        java.util.Map<Long, CandidateProfileFullResponse> profiles = candidateService.getProfilesForMatching(
                applications.stream().map(Application::getCandidateId).collect(java.util.stream.Collectors.toSet()));

        // CV đã nộp kèm đơn, nạp theo lô: chấm đúng bản ứng viên đã nộp (hồ sơ online có thể đã sửa sau khi nộp)
        java.util.Map<Long, CvDocument> submittedCvs = cvDocumentRepository.findAllByIds(applications.stream()
                .map(Application::getCvId).filter(Objects::nonNull).collect(java.util.stream.Collectors.toSet()));

        // CV tạo trên Worklify thì chấm theo nội dung CV; CV tải lên (PDF) hoặc CV không đọc được thì dùng
        // hồ sơ online; không có cả hai thì ghi chú lý do thay vì chấm.
        List<ApplicationMatchResponse.ApplicationMatchResponseBuilder> rows = new ArrayList<>();
        List<CvJdScoreRequest.Cv> cvsToScore = new ArrayList<>();
        List<Integer> scoredRowIndexes = new ArrayList<>();

        for (Application app : applications) {
            ApplicationMatchResponse.ApplicationMatchResponseBuilder row = ApplicationMatchResponse.builder()
                    .applicationId(app.getId())
                    .candidateId(app.getCandidateId())
                    .status(app.getStatus())
                    .appliedAt(app.getAppliedAt());
            CandidateProfileFullResponse profile = profiles.get(app.getCandidateId());
            if (profile != null && profile.getProfile() != null) {
                row.candidateName(profile.getProfile().getFullName());
            }
            CvDocument submitted = app.getCvId() == null ? null : submittedCvs.get(app.getCvId());
            java.util.Optional<SubmittedCvText.Content> fromCv = submitted == null || !Boolean.TRUE.equals(submitted.getIsGenerated())
                    ? java.util.Optional.empty()
                    : SubmittedCvText.read(submitted.getRawText());

            CvJdScoreRequest.Cv cv = null;
            if (fromCv.isPresent()) {
                SubmittedCvText.Content content = fromCv.get();
                cv = CvJdScoreRequest.Cv.builder()
                        .text(content.text())
                        .skills(content.skills())
                        // CV không có ngày tháng dạng chuẩn: số năm kinh nghiệm lấy từ hồ sơ online nếu có
                        .yearsOfExperience(profile == null ? null : totalYearsOfExperience(profile.getExperiences()))
                        .build();
                row.source(ApplicationMatchResponse.SOURCE_SUBMITTED_CV);
                if (profile == null || profile.getProfile() == null) {
                    row.candidateName(content.fullName());
                }
            } else if (profile != null) {
                CvJdScoreRequest.Cv fromProfile = toCvInput(profile);
                if (!fromProfile.getText().isBlank()) {
                    cv = fromProfile;
                    row.source(ApplicationMatchResponse.SOURCE_ONLINE_PROFILE);
                }
            }

            if (cv == null) {
                row.note(profile == null
                        ? "Ứng viên nộp CV dạng file và chưa tạo hồ sơ online nên chưa chấm được."
                        : "CV đã nộp là file tải lên và hồ sơ online còn trống nên chưa chấm được.");
            } else {
                scoredRowIndexes.add(rows.size());
                cvsToScore.add(cv);
            }
            rows.add(row);
        }

        if (!cvsToScore.isEmpty()) {
            List<CvJdScoreResponse> scores = cvJdScoringPort.scoreBatch(
                    CvJdBatchRequest.builder().jd(toJdInput(job)).cvs(cvsToScore).build());
            for (int i = 0; i < scoredRowIndexes.size() && i < scores.size(); i++) {
                rows.get(scoredRowIndexes.get(i)).match(scores.get(i));
            }
        }

        return rows.stream()
                .map(ApplicationMatchResponse.ApplicationMatchResponseBuilder::build)
                .sorted(Comparator.comparing(
                        (ApplicationMatchResponse r) -> r.getMatch() != null ? r.getMatch().getScore() : null,
                        Comparator.nullsLast(Comparator.reverseOrder())))
                .toList();
    }

    // ---------------------------------------------------------------------
    // Agent gợi ý sửa CV
    // ---------------------------------------------------------------------

    @Override
    public CvAdviceResponse adviseCandidateForJob(String candidateEmail, Long jobId) {
        User candidate = findUserByEmail(candidateEmail);
        JobPosting job = findPublicJob(jobId);
        CandidateProfileFullResponse profile = candidateService.getFullProfile(candidate.getId());

        List<CvAdviceRequest.Section> sections = toSections(profile);
        boolean hasContent = sections.stream().anyMatch(s -> s.getText() != null && !s.getText().isBlank());
        if (!hasContent) {
            throw new IllegalArgumentException(
                    "Hồ sơ của bạn chưa có phần giới thiệu, kinh nghiệm hay dự án nào để AI gợi ý chỉnh sửa.");
        }

        // Hạn mức lượt AI mỗi tháng theo gói: giữ lượt trước khi gọi agent (25-60 giây), lỗi thì trả lại
        // để chỉ tính lượt khi có kết quả. Giữ trước nên gửi nhiều request cùng lúc cũng không vượt hạn mức.
        var feature = com.worklify.application.subscription.PlanFeature.AI_ADVICE_PER_MONTH;
        String quotaPeriod = planGuard.reserveMonthlyUse(candidate.getId(), feature);
        CvAdviceResponse advice;
        try {
            advice = cvAdvicePort.advise(CvAdviceRequest.builder()
                    .sections(sections)
                    .skills(collectSkills(profile))
                    .yearsOfExperience(totalYearsOfExperience(profile.getExperiences()))
                    .context(buildContextText(profile))
                    .jd(toJdInput(job))
                    .build());
        } catch (RuntimeException e) {
            planGuard.releaseMonthlyUse(candidate.getId(), feature, quotaPeriod);
            throw e;
        }
        return advice;
    }

    @Override
    public void applySuggestion(String candidateEmail, ApplyCvSuggestionRequest request) {
        // Kiểm tra trong code vì dự án chưa có hibernate-validator nên @NotBlank/@Valid không có tác dụng.
        if (request.getSectionType() == null || request.getText() == null || request.getText().isBlank()) {
            throw new IllegalArgumentException("Nội dung gợi ý không được để trống");
        }
        if (request.getText().length() > 5000) {
            throw new IllegalArgumentException("Nội dung tối đa 5000 ký tự");
        }
        Long userId = findUserByEmail(candidateEmail).getId();
        String text = request.getText().trim();

        // Chỉ tìm mục cần sửa trong chính hồ sơ của người đang đăng nhập -> không sửa được hồ sơ người khác.
        switch (CvSectionType.fromValue(request.getSectionType())) {
            case SUMMARY -> {
                CandidateProfileResponse p = candidateService.getProfileByUserId(userId);
                CandidateProfileRequest update = new CandidateProfileRequest();
                update.setFullName(p.getFullName());
                update.setHeadline(p.getHeadline());
                update.setPhone(p.getPhone());
                update.setEmailContact(p.getEmailContact());
                update.setGender(p.getGender());
                update.setDob(p.getDob());
                update.setAddress(p.getAddress());
                update.setWebsiteUrl(p.getWebsiteUrl());
                update.setLinkedinUrl(p.getLinkedinUrl());
                update.setGithubUrl(p.getGithubUrl());
                update.setSummary(text);
                candidateService.updateProfile(userId, update);
            }
            case EXPERIENCE -> {
                ExperienceResponse e = candidateService.getExperiencesByUserId(userId).stream()
                        .filter(x -> Objects.equals(x.getId(), request.getSectionId()))
                        .findFirst()
                        .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy kinh nghiệm này trong hồ sơ của bạn"));
                ExperienceRequest update = new ExperienceRequest();
                update.setCompanyName(e.getCompanyName());
                update.setPosition(e.getPosition());
                update.setEmploymentType(e.getEmploymentType());
                update.setLocation(e.getLocation());
                update.setStartDate(e.getStartDate());
                update.setEndDate(e.getEndDate());
                update.setCurrent(e.isCurrent());
                update.setDisplayOrder(e.getDisplayOrder());
                update.setDescription(text);
                candidateService.updateExperience(userId, e.getId(), update);
            }
            case PROJECT -> {
                ProjectResponse pr = candidateService.getProjectsByUserId(userId).stream()
                        .filter(x -> Objects.equals(x.getId(), request.getSectionId()))
                        .findFirst()
                        .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy dự án này trong hồ sơ của bạn"));
                ProjectRequest update = new ProjectRequest();
                update.setProjectName(pr.getProjectName());
                update.setRole(pr.getRole());
                update.setTechStack(pr.getTechStack());
                update.setProjectUrl(pr.getProjectUrl());
                update.setStartDate(pr.getStartDate());
                update.setEndDate(pr.getEndDate());
                update.setCurrent(pr.isCurrent());
                update.setDisplayOrder(pr.getDisplayOrder());
                update.setDescription(text);
                candidateService.updateProject(userId, pr.getId(), update);
            }
        }
    }

    /** Phần hồ sơ agent không viết lại nhưng vẫn tính vào điểm (giống {@link #buildCvText}). */
    private String buildContextText(CandidateProfileFullResponse full) {
        List<String> lines = new ArrayList<>();
        if (full.getProfile() != null) {
            lines.add(full.getProfile().getHeadline());
        }
        for (EducationResponse ed : nullSafe(full.getEducations())) {
            lines.add(joinInline(ed.getDegree(), ed.getMajor(), ed.getSchoolName()));
        }
        for (CertificationResponse c : nullSafe(full.getCertifications())) {
            lines.add("Chứng chỉ " + joinInline(c.getName(), c.getIssuingOrg()));
        }
        for (LanguageResponse l : nullSafe(full.getLanguages())) {
            lines.add("Ngoại ngữ " + joinInline(l.getLanguageName(), l.getProficiency()));
        }
        return joinLines(lines.toArray(String[]::new));
    }

    /** Các mục agent có thể viết lại: phần giới thiệu (luôn có, kể cả đang trống), kinh nghiệm, dự án. */
    private List<CvAdviceRequest.Section> toSections(CandidateProfileFullResponse full) {
        List<CvAdviceRequest.Section> sections = new ArrayList<>();
        CandidateProfileResponse p = full.getProfile();
        sections.add(CvAdviceRequest.Section.builder()
                .type(CvSectionType.SUMMARY.getValue())
                .title("Giới thiệu bản thân")
                .text(p != null ? orEmpty(p.getSummary()) : "")
                .build());
        for (ExperienceResponse e : nullSafe(full.getExperiences())) {
            sections.add(CvAdviceRequest.Section.builder()
                    .type(CvSectionType.EXPERIENCE.getValue())
                    .id(e.getId())
                    .title(joinInline(e.getPosition(), e.getCompanyName()))
                    .text(orEmpty(e.getDescription()))
                    .build());
        }
        for (ProjectResponse pr : nullSafe(full.getProjects())) {
            sections.add(CvAdviceRequest.Section.builder()
                    .type(CvSectionType.PROJECT.getValue())
                    .id(pr.getId())
                    .title(joinInline(pr.getProjectName(), pr.getRole(), pr.getTechStack()))
                    .text(orEmpty(pr.getDescription()))
                    .build());
        }
        return sections.size() > MAX_ADVICE_SECTIONS ? sections.subList(0, MAX_ADVICE_SECTIONS) : sections;
    }

    // ---------------------------------------------------------------------
    // Phân quyền & tra cứu
    // ---------------------------------------------------------------------

    private User findUserByEmail(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản đang đăng nhập"));
    }

    private JobPosting findJob(Long jobId) {
        return jobPostingRepository.findById(jobId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tin tuyển dụng"));
    }

    /**
     * Tin mà ứng viên được chấm điểm / nhờ AI gợi ý: phải đang công khai như ở trang chi tiết tin
     * (ACTIVE hoặc CLOSED, công ty không bị từ chối, chủ tin không bị khoá). Tin chờ duyệt / bị từ chối trả 404 để không lộ nội dung JD.
     */
    private JobPosting findPublicJob(Long jobId) {
        JobPosting job = findJob(jobId);
        boolean publiclyVisible = (job.getStatus() == JobStatus.ACTIVE || job.getStatus() == JobStatus.CLOSED)
                && !companyProfileRepository.isHiddenFromPublic(job.getCompanyId());
        if (!publiclyVisible) {
            throw new ResourceNotFoundException("Không tìm thấy tin tuyển dụng");
        }
        return job;
    }

    private void assertEmployerOwnsJob(User employer, JobPosting job) {
        CompanyProfile company = companyProfileRepository.findByUserId(employer.getId())
                .orElseThrow(() -> new ForbiddenOperationException("Bạn chưa có hồ sơ doanh nghiệp."));
        if (!Objects.equals(company.getId(), job.getCompanyId())) {
            throw new ForbiddenOperationException("Bạn không có quyền xem ứng viên của tin tuyển dụng này.");
        }
    }

    private static DomainPageable firstPage(int size) {
        return new DomainPageable() {
            @Override
            public int getPageNumber() { return 0; }

            @Override
            public int getPageSize() { return size; }

            @Override
            public Pageable toSpringPageable() { return PageRequest.of(0, size); }
        };
    }

    // ---------------------------------------------------------------------
    // Ghép hồ sơ online / tin tuyển dụng thành văn bản để backend-ml đọc
    // ---------------------------------------------------------------------

    private CvJdScoreRequest.Jd toJdInput(JobPosting job) {
        return CvJdScoreRequest.Jd.builder()
                .text(joinLines(job.getTitle(), job.getDescription(), job.getRequirements()))
                .build();
    }

    private CvJdScoreRequest.Cv toCvInput(CandidateProfileFullResponse profile) {
        return CvJdScoreRequest.Cv.builder()
                .text(buildCvText(profile))
                .skills(collectSkills(profile))
                .yearsOfExperience(totalYearsOfExperience(profile.getExperiences()))
                .build();
    }

    private String buildCvText(CandidateProfileFullResponse full) {
        List<String> lines = new ArrayList<>();
        CandidateProfileResponse p = full.getProfile();
        if (p != null) {
            lines.add(p.getHeadline());
            lines.add(p.getSummary());
        }

        List<String> skills = collectSkills(full);
        if (!skills.isEmpty()) {
            lines.add("Kỹ năng: " + String.join(", ", skills));
        }
        for (ExperienceResponse e : nullSafe(full.getExperiences())) {
            lines.add(joinInline(e.getPosition(), e.getCompanyName()) + ": " + orEmpty(e.getDescription()));
        }
        for (ProjectResponse pr : nullSafe(full.getProjects())) {
            lines.add("Dự án " + joinInline(pr.getProjectName(), pr.getRole(), pr.getTechStack()) + ": " + orEmpty(pr.getDescription()));
        }
        for (EducationResponse ed : nullSafe(full.getEducations())) {
            lines.add(joinInline(ed.getDegree(), ed.getMajor(), ed.getSchoolName()));
        }
        for (CertificationResponse c : nullSafe(full.getCertifications())) {
            lines.add("Chứng chỉ " + joinInline(c.getName(), c.getIssuingOrg()));
        }
        for (LanguageResponse l : nullSafe(full.getLanguages())) {
            lines.add("Ngoại ngữ " + joinInline(l.getLanguageName(), l.getProficiency()));
        }
        return joinLines(lines.toArray(String[]::new));
    }

    private List<String> collectSkills(CandidateProfileFullResponse full) {
        Stream<String> fromSkillBlock = nullSafe(full.getSkills()).stream().map(CandidateSkillResponse::getSkillName);
        Stream<String> fromProfile = full.getProfile() != null ? nullSafe(full.getProfile().getSkills()).stream() : Stream.empty();
        Set<String> unique = Stream.concat(fromSkillBlock, fromProfile)
                .filter(s -> s != null && !s.isBlank())
                .map(String::trim)
                .collect(Collectors.toCollection(LinkedHashSet::new));
        return new ArrayList<>(unique);
    }

    /** Tổng số năm kinh nghiệm (không trừ các khoảng thời gian chồng lấn), làm tròn 1 chữ số. */
    private Double totalYearsOfExperience(List<ExperienceResponse> experiences) {
        long months = 0;
        for (ExperienceResponse e : nullSafe(experiences)) {
            if (e.getStartDate() == null) {
                continue;
            }
            LocalDate end = (e.isCurrent() || e.getEndDate() == null) ? LocalDate.now() : e.getEndDate();
            months += Math.max(0, ChronoUnit.MONTHS.between(e.getStartDate(), end));
        }
        return Math.round(months / 12.0 * 10) / 10.0;
    }

    private static <T> List<T> nullSafe(List<T> list) {
        return list != null ? list : List.of();
    }

    private static String orEmpty(String s) {
        return s != null ? s : "";
    }

    private static String joinInline(String... parts) {
        StringJoiner joiner = new StringJoiner(" - ");
        Stream.of(parts).filter(Objects::nonNull).filter(s -> !s.isBlank()).forEach(joiner::add);
        return joiner.toString();
    }

    private static String joinLines(String... parts) {
        return Stream.of(parts)
                .filter(Objects::nonNull)
                .map(String::trim)
                .filter(s -> !s.isEmpty() && !s.equals(":"))
                .collect(Collectors.joining("\n"));
    }
}
