package com.worklify.application.matching.service.impl;

import com.worklify.application.candidate.dto.CandidateProfileFullResponse;
import com.worklify.application.candidate.dto.CandidateProfileResponse;
import com.worklify.application.candidate.dto.CandidateSkillResponse;
import com.worklify.application.candidate.dto.CertificationResponse;
import com.worklify.application.candidate.dto.EducationResponse;
import com.worklify.application.candidate.dto.ExperienceResponse;
import com.worklify.application.candidate.dto.LanguageResponse;
import com.worklify.application.candidate.dto.ProjectResponse;
import com.worklify.application.matching.dto.CvJdScoreRequest;
import com.worklify.domain.job.model.JobPosting;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.StringJoiner;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Ghép hồ sơ online / tin tuyển dụng thành văn bản để backend-ml đọc. Dùng chung cho chấm điểm, bản đồ kỹ năng và
 * báo việc hợp, để cùng một hồ sơ và tin luôn ra cùng một điểm.
 */
public final class MatchInputs {

    private MatchInputs() {
    }

    public static CvJdScoreRequest.Jd toJdInput(JobPosting job) {
        return CvJdScoreRequest.Jd.builder()
                .text(joinLines(job.getTitle(), job.getDescription(), job.getRequirements()))
                .build();
    }

    public static CvJdScoreRequest.Cv toCvInput(CandidateProfileFullResponse profile) {
        return CvJdScoreRequest.Cv.builder()
                .text(buildCvText(profile))
                .skills(collectSkills(profile))
                .yearsOfExperience(totalYearsOfExperience(profile.getExperiences()))
                .build();
    }

    public static String buildCvText(CandidateProfileFullResponse full) {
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

    public static List<String> collectSkills(CandidateProfileFullResponse full) {
        Stream<String> fromSkillBlock = nullSafe(full.getSkills()).stream().map(CandidateSkillResponse::getSkillName);
        Stream<String> fromProfile = full.getProfile() != null ? nullSafe(full.getProfile().getSkills()).stream() : Stream.empty();
        Set<String> unique = Stream.concat(fromSkillBlock, fromProfile)
                .filter(s -> s != null && !s.isBlank())
                .map(String::trim)
                .collect(Collectors.toCollection(LinkedHashSet::new));
        return new ArrayList<>(unique);
    }

    /** Tổng số năm kinh nghiệm (không trừ các khoảng thời gian chồng lấn), làm tròn 1 chữ số. */
    public static Double totalYearsOfExperience(List<ExperienceResponse> experiences) {
        long months = 0;
        LocalDate from = null;
        LocalDate to = null;
        // Gộp các khoảng chồng nhau: hai việc làm song song trong 2 năm là 2 năm kinh nghiệm, không phải 4
        for (ExperienceResponse e : nullSafe(experiences).stream().filter(x -> x.getStartDate() != null)
                .sorted(java.util.Comparator.comparing(ExperienceResponse::getStartDate)).toList()) {
            LocalDate end = (e.isCurrent() || e.getEndDate() == null) ? LocalDate.now() : e.getEndDate();
            if (from != null && !e.getStartDate().isAfter(to)) {
                to = end.isAfter(to) ? end : to;
                continue;
            }
            months += monthsBetween(from, to);
            from = e.getStartDate();
            to = end;
        }
        months += monthsBetween(from, to);
        return Math.round(months / 12.0 * 10) / 10.0;
    }

    private static long monthsBetween(LocalDate from, LocalDate to) {
        return from == null ? 0 : Math.max(0, ChronoUnit.MONTHS.between(from, to));
    }

    static <T> List<T> nullSafe(List<T> list) {
        return list != null ? list : List.of();
    }

    static String orEmpty(String s) {
        return s != null ? s : "";
    }

    static String joinInline(String... parts) {
        StringJoiner joiner = new StringJoiner(" - ");
        Stream.of(parts).filter(Objects::nonNull).filter(s -> !s.isBlank()).forEach(joiner::add);
        return joiner.toString();
    }

    static String joinLines(String... parts) {
        return Stream.of(parts)
                .filter(Objects::nonNull)
                .map(String::trim)
                .filter(s -> !s.isEmpty() && !s.equals(":"))
                .collect(Collectors.joining("\n"));
    }
}
