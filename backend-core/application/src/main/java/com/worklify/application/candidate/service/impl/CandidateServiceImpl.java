package com.worklify.application.candidate.service.impl;

import com.worklify.application.common.exception.ForbiddenOperationException;
import com.worklify.application.common.exception.ResourceNotFoundException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.worklify.application.candidate.dto.*;
import com.worklify.application.candidate.port.CvPdfImportPort;
import com.worklify.application.candidate.service.CandidateService;
import com.worklify.application.candidate.service.CvDigitalPdfExportRunner;
import com.worklify.application.common.dto.PageResponse;
import com.worklify.application.common.exception.CvPdfImportException;
import com.worklify.application.common.port.CvParsingMode;
import com.worklify.application.common.port.CvParsingPort;
import com.worklify.application.common.port.FileStoragePort;
import com.worklify.application.common.upload.UploadedFiles;
import com.worklify.application.referencedata.ReferenceValueType;
import com.worklify.application.referencedata.dto.ReferenceValueResponse;
import com.worklify.application.referencedata.dto.SuggestionRequest;
import com.worklify.domain.candidate.model.*;
import com.worklify.domain.candidate.repository.*;
import com.worklify.domain.common.DomainPage;
import com.worklify.domain.common.DomainPageable;
import com.worklify.domain.referencedata.model.ReferenceValue;
import com.worklify.domain.referencedata.model.ReferenceValueSuggestion;
import com.worklify.domain.referencedata.model.SuggestionStatus;
import com.worklify.domain.referencedata.model.SuggestionType;
import com.worklify.domain.referencedata.repository.ReferenceValueRepository;
import com.worklify.domain.referencedata.repository.ReferenceValueSuggestionRepository;
import com.worklify.application.referencedata.dto.SuggestionResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class CandidateServiceImpl implements CandidateService {

    private final CandidateProfileRepository candidateProfileRepository;
    private final CvDocumentRepository cvDocumentRepository;
    private final CandidateSkillRepository candidateSkillRepository;
    private final ReferenceValueRepository referenceValueRepository;
    private final ReferenceValueSuggestionRepository referenceValueSuggestionRepository;
    private final CandidateProfileLayoutRepository candidateProfileLayoutRepository;
    private final FileStoragePort fileStoragePort;
    private final ObjectMapper objectMapper;
    private final EducationRepository educationRepository;
    private final ExperienceRepository experienceRepository;
    private final ProjectRepository projectRepository;
    private final CertificationRepository certificationRepository;
    private final ActivityRepository activityRepository;
    private final AwardRepository awardRepository;
    private final HobbyRepository hobbyRepository;
    private final LanguageRepository languageRepository;
    private final CvParsingPort cvParsingPort;
    private final CvDigitalPdfExportRunner cvDigitalPdfExportRunner;
    private final CvPdfImportPort cvPdfImportPort;
    private final com.worklify.domain.application.repository.ApplicationRepository applicationRepository;
    private final com.worklify.application.subscription.PlanGuard planGuard;
    private final com.worklify.domain.auth.repository.UserRepository userRepository;

    @Override
    public CandidateProfileResponse createProfile(Long userId, CandidateProfileRequest request) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseGet(() -> CandidateProfile.create(userId, request.getFullName()));

        profile.updateProfileDetails(
                request.getFullName(),
                request.getHeadline(),
                request.getPhone(),
                request.getEmailContact(),
                request.getGender(),
                request.getDob(),
                request.getAddress(),
                request.getSummary()
        );
        profile.updateSocialLinks(request.getWebsiteUrl(), request.getLinkedinUrl(), request.getGithubUrl());

        CandidateProfile saved = candidateProfileRepository.save(profile);

        // Thêm kỹ năng từ chuỗi phân cách dấu phẩy (nếu có), giữ nguyên kỹ năng đã có
        addSkillsFromCsv(userId, saved.getId(), request.getSkills());

        return mapToProfileResponse(saved);
    }

    @Override
    public CandidateProfileResponse updateProfile(Long userId, CandidateProfileRequest request) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));

        // [SỬA] Khớp chữ ký mới của updateProfileDetails và thêm updateSocialLinks
        profile.updateProfileDetails(
                request.getFullName(),
                request.getHeadline(),
                request.getPhone(),
                request.getEmailContact(),
                request.getGender(),
                request.getDob(),
                request.getAddress(),
                request.getSummary()
        );
        profile.updateSocialLinks(request.getWebsiteUrl(), request.getLinkedinUrl(), request.getGithubUrl());

        CandidateProfile saved = candidateProfileRepository.save(profile);
        return mapToProfileResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public CandidateProfileResponse getProfileByUserId(Long userId) {
        return mapToProfileResponse(
                candidateProfileRepository.findByUserId(userId)
                        .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."))
        );
    }

    // [THÊM MỚI] Upload Avatar
    @Override
    public CandidateProfileResponse uploadAvatar(Long userId, MultipartFile file) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));

        String extension = UploadedFiles.requireImage(file);
        String oldAvatar = profile.getAvatarUrl();
        String savedRelativePath = fileStoragePort.storeFile(
                file, "avatars", String.valueOf(userId), UploadedFiles.randomName(extension));
        profile.updateAvatar("/uploads/" + savedRelativePath);

        CandidateProfileResponse response = mapToProfileResponse(candidateProfileRepository.save(profile));
        UploadedFiles.deleteAfterCommit(fileStoragePort, oldAvatar);
        return response;
    }

    @Override
    public CvDocumentResponse uploadCv(Long userId, MultipartFile file) {
        userRepository.lockById(userId); // nhiều request cùng lúc không vượt hạn mức số CV
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new IllegalArgumentException("Yêu cầu tạo hồ sơ cá nhân trước khi tải CV lên."));

        requirePdf(file);
        requireCvRoom(userId, profile.getId());

        // Tên file trên đĩa là UUID: không trùng/ghi đè giữa các lần tải, không đoán được đường dẫn /uploads/...
        String savedRelativePath = fileStoragePort.storeFile(
                file, "cv", String.valueOf(userId), java.util.UUID.randomUUID() + ".pdf");

        // cv_data (JSON) chỉ dành cho CV tạo bằng trình tạo CV; CV tải lên chỉ có file PDF
        CvDocument cv = CvDocument.upload(profile.getId(), "/uploads/" + savedRelativePath, displayFileName(file), null);

        return mapToCvResponse(cvDocumentRepository.save(cv));
    }

    private static final int MAX_FILE_NAME_LENGTH = 200;

    /** Chỉ nhận PDF thật (kiểm tra chữ ký "%PDF-" ở đầu file, không tin đuôi file hay Content-Type). */
    static void requirePdf(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Vui lòng chọn file CV.");
        }
        byte[] header = new byte[5];
        try (java.io.InputStream in = file.getInputStream()) {
            if (in.readNBytes(header, 0, header.length) < header.length
                    || !"%PDF-".equals(new String(header, java.nio.charset.StandardCharsets.US_ASCII))) {
                throw new IllegalArgumentException("Chỉ hỗ trợ CV dạng PDF.");
            }
        } catch (IOException e) {
            throw new IllegalArgumentException("Không đọc được file CV.", e);
        }
    }

    /** Tên hiển thị: bỏ đường dẫn, giới hạn độ dài, luôn có đuôi .pdf. */
    static String displayFileName(MultipartFile file) {
        String name = file.getOriginalFilename() == null ? "" : file.getOriginalFilename();
        name = name.replaceAll(".*[/\\\\]", "").replaceAll("[\\p{Cntrl}]", "").trim();
        if (name.isEmpty()) name = "CV.pdf";
        if (!name.toLowerCase(java.util.Locale.ROOT).endsWith(".pdf")) name += ".pdf";
        if (name.length() > MAX_FILE_NAME_LENGTH) {
            name = name.substring(0, MAX_FILE_NAME_LENGTH - 4) + ".pdf";
        }
        return name;
    }

    @Override
    public CvDocumentResponse saveGeneratedCv(Long userId, String rawText) {
        userRepository.lockById(userId); // nhiều request cùng lúc không vượt hạn mức số CV
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new IllegalArgumentException("Yêu cầu tạo hồ sơ cá nhân trước khi lưu bản thảo CV."));

        Long candidateId = profile.getId();
        requireCvRoom(userId, candidateId);
        requireTemplateAllowed(userId, rawText, null);

        CvDocument cv = CvDocument.generate(candidateId, "CV_Tu_Tao", rawText);
        CvDocument saved = cvDocumentRepository.save(cv);

        exportPdfAfterCommit(saved.getId());

        return mapToCvResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public CvDocumentResponse getLatestGeneratedCv(Long userId) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new IllegalArgumentException("Người dùng chưa có hồ sơ ứng viên."));

        return cvDocumentRepository.findByCandidateId(profile.getId()).stream()
                .filter(cv -> Boolean.TRUE.equals(cv.getIsGenerated()))
                .max(java.util.Comparator.comparing(CvDocument::getCreatedAt))
                .map(this::mapToCvResponse)
                .orElse(null);
    }

    @Override
    @Transactional(readOnly = true)
    public List<CvDocumentResponse> getCvsByUserId(Long userId) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));

        return cvDocumentRepository.findByCandidateId(profile.getId()).stream()
                .map(this::mapToCvResponse)
                .collect(Collectors.toList());
    }

    @Override
    public void deleteCv(Long userId, Long cvId) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));

        CvDocument cv = cvDocumentRepository.findById(cvId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy CV."));

        if (!cv.getCandidateId().equals(profile.getId())) {
            throw new ForbiddenOperationException("Bạn không có quyền xóa CV này.");
        }

        // Xoá CV đang nằm trong đơn chưa xử lý xong thì NTD mất CV
        // của đơn đó, nên chặn lại. Đơn đã ACCEPTED/REJECTED thì cho xoá.
        long openApplications = applicationRepository.findByCvId(cvId).stream()
                .filter(app -> !app.getStatus().nextStatuses().isEmpty())
                .count();
        if (openApplications > 0) {
            throw new IllegalStateException("CV đang được dùng trong " + openApplications
                    + " đơn ứng tuyển chưa có kết quả. Hãy rút đơn hoặc chờ nhà tuyển dụng xử lý rồi xoá.");
        }

        // Đơn đã đóng vẫn giữ lại, chỉ gỡ CV (DB tạo bằng ddl-auto không có khoá ngoại ON DELETE SET NULL).
        applicationRepository.detachCv(cvId);
        cvDocumentRepository.deleteById(cvId);
        UploadedFiles.deleteAfterCommit(fileStoragePort, cv.getFilePath(), cv.getDigitalPdfPath(), cv.getThumbnailPath());
    }

    @Override
    @Transactional(readOnly = true)
    public List<CandidateSkillResponse> getSkillsByUserId(Long userId) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));

        List<CandidateSkill> skills = candidateSkillRepository.findByCandidateId(profile.getId());
        // Tên kỹ năng tra một lần cho cả danh sách (trước đây mỗi kỹ năng một truy vấn)
        java.util.Map<Long, ReferenceValue> catalog = referenceValueRepository.findAllByIds(
                skills.stream().map(CandidateSkill::getSkillId).collect(Collectors.toSet()));
        return skills.stream()
                .sorted(Comparator.comparingInt(CandidateSkill::getDisplayOrder))
                .map(cs -> {
                    ReferenceValue skill = catalog.get(cs.getSkillId());
                    if (skill == null) {
                        throw new IllegalArgumentException("Kỹ năng không tồn tại.");
                    }
                    return mapToCandidateSkillResponse(cs, skill);
                })
                .collect(Collectors.toList());
    }

    @Override
    public CandidateSkillResponse createSkill(Long userId, CandidateSkillRequest request) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));

        ReferenceValue skill = resolveOrAddSkill(userId, request.getSkillName());
        if (candidateSkillRepository.findByCandidateIdAndSkillId(profile.getId(), skill.getId()).isPresent()) {
            throw new IllegalStateException("Kỹ năng '" + skill.getName() + "' đã có trong hồ sơ.");
        }

        CandidateSkill cs = CandidateSkill.builder()
                .candidateId(profile.getId())
                .skillId(skill.getId())
                .level(request.getLevel())
                .note(request.getDescription())
                .yearsOfEx(0)
                .displayOrder(nextSkillDisplayOrder(profile.getId()))
                .build();

        candidateSkillRepository.save(cs);

        return mapToCandidateSkillResponse(cs, skill);
    }

    @Override
    public CandidateSkillResponse updateSkill(Long userId, Long skillId, CandidateSkillRequest request) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));

        CandidateSkill oldCs = candidateSkillRepository.findByCandidateIdAndSkillId(profile.getId(), skillId)
                .orElseThrow(() -> new IllegalArgumentException("Kỹ năng này chưa được thêm vào hồ sơ."));
        ReferenceValue targetSkill = resolveOrAddSkill(userId, request.getSkillName());

        if (!oldCs.getSkillId().equals(targetSkill.getId())) {
            if (candidateSkillRepository.findByCandidateIdAndSkillId(profile.getId(), targetSkill.getId()).isPresent()) {
                throw new IllegalStateException("Kỹ năng '" + targetSkill.getName() + "' đã có trong hồ sơ.");
            }
            candidateSkillRepository.deleteByCandidateIdAndSkillId(profile.getId(), skillId);
        }

        CandidateSkill newCs = CandidateSkill.builder()
                .candidateId(profile.getId())
                .skillId(targetSkill.getId())
                .level(request.getLevel())
                .note(request.getDescription())
                .yearsOfEx(oldCs.getYearsOfEx())
                .displayOrder(oldCs.getDisplayOrder()) // giữ nguyên vị trí cũ khi chỉ đổi tên/level
                .build();

        candidateSkillRepository.save(newCs);

        return mapToCandidateSkillResponse(newCs, targetSkill);
    }

    /** Gói Miễn phí/Pro giới hạn số CV lưu được (CV_LIMIT). */
    private void requireCvRoom(Long userId, Long candidateId) {
        planGuard.requireRoomFor(userId, com.worklify.application.subscription.PlanFeature.CV_LIMIT,
                cvDocumentRepository.countByCandidateId(candidateId));
    }

    /** Mẫu CV chỉ dành cho gói Pro/Premium (khớp cờ premium trong registry.js của frontend). */
    static final java.util.Set<String> PREMIUM_TEMPLATE_IDS = java.util.Set.of("modern", "minimal", "elegant");

    /**
     * Lưu CV dùng mẫu cao cấp cần gói có PREMIUM_TEMPLATES. CV đang dùng sẵn mẫu đó (tạo khi còn gói)
     * vẫn sửa được, chỉ chặn khi đổi sang mẫu cao cấp.
     */
    private void requireTemplateAllowed(Long userId, String rawText, String previousRawText) {
        String template = templateIdOf(rawText);
        if (template == null || !PREMIUM_TEMPLATE_IDS.contains(template)) return;
        if (template.equals(templateIdOf(previousRawText))) return;
        planGuard.requireFeature(userId, com.worklify.application.subscription.PlanFeature.PREMIUM_TEMPLATES);
    }

    private String templateIdOf(String rawText) {
        if (rawText == null || rawText.isBlank()) return null;
        try {
            com.fasterxml.jackson.databind.JsonNode node = objectMapper.readTree(rawText).path("settings").path("template");
            return node.isTextual() ? node.asText() : null;
        } catch (Exception e) {
            return null;
        }
    }

    private int nextSkillDisplayOrder(Long candidateId) {
        return candidateSkillRepository.findByCandidateId(candidateId).stream()
                .mapToInt(CandidateSkill::getDisplayOrder)
                .max()
                .orElse(-1) + 1;
    }

    private CandidateSkillResponse mapToCandidateSkillResponse(CandidateSkill cs, ReferenceValue skill) {
        return CandidateSkillResponse.builder()
                .id(skill.getId())
                .skillName(skill.getName())
                .level(cs.getLevel())
                .yearsOfEx(cs.getYearsOfEx())
                .description(cs.getNote())
                .displayOrder(cs.getDisplayOrder())
                .build();
    }

    @Override
    public void removeSkillFromCandidate(Long userId, Long skillId) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));
        candidateSkillRepository.deleteByCandidateIdAndSkillId(profile.getId(), skillId);
    }

    @Override
    public CvDocumentResponse renameCv(Long userId, Long cvId, String newName) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));

        CvDocument cv = cvDocumentRepository.findById(cvId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy CV."));

        if (!cv.getCandidateId().equals(profile.getId())) {
            throw new ForbiddenOperationException("Bạn không có quyền sửa CV này.");
        }

        cv.rename(newName);

        return mapToCvResponse(cvDocumentRepository.save(cv));
    }

    // ====================================================
    // PRIVATE HELPERS
    // ====================================================

    /** Thêm các kỹ năng trong chuỗi "a, b, c" vào hồ sơ; kỹ năng đã có thì bỏ qua, không xoá kỹ năng cũ. */
    private void addSkillsFromCsv(Long userId, Long candidateId, String csvSkills) {
        if (csvSkills == null || csvSkills.isBlank()) return;

        int order = nextSkillDisplayOrder(candidateId);
        for (String skillName : csvSkills.split(",")) {
            if (skillName.isBlank()) continue;
            ReferenceValue skill = resolveOrAddSkill(userId, skillName);
            if (candidateSkillRepository.findByCandidateIdAndSkillId(candidateId, skill.getId()).isPresent()) continue;

            CandidateSkill cs = new CandidateSkill(candidateId, skill.getId());
            cs.reorder(order++);
            candidateSkillRepository.save(cs);
        }
    }

    /**
     * Tìm kỹ năng trong danh mục theo tên (không phân biệt hoa thường). Chưa có thì thêm ngay
     * để ứng viên dùng được, đồng thời ghi một đề xuất PENDING để admin hậu kiểm
     * (giữ, hoặc gộp vào kỹ năng có sẵn / xoá khi từ chối).
     */
    private ReferenceValue resolveOrAddSkill(Long userId, String rawName) {
        String name = rawName == null ? "" : rawName.trim().replaceAll("\\s+", " ");
        if (name.isEmpty()) {
            throw new IllegalArgumentException("Tên kỹ năng không được để trống.");
        }
        if (name.length() > MAX_SKILL_NAME_LENGTH) {
            throw new IllegalArgumentException("Tên kỹ năng tối đa " + MAX_SKILL_NAME_LENGTH + " ký tự.");
        }
        return referenceValueRepository.findByTypeAndNameIgnoreCase(ReferenceValueType.SKILL, name)
                .orElseGet(() -> {
                    ReferenceValue created = referenceValueRepository.save(
                            ReferenceValue.create(ReferenceValueType.SKILL, name));
                    referenceValueSuggestionRepository.save(ReferenceValueSuggestion.recordAddedByCandidate(
                            ReferenceValueType.SKILL, created.getName(), userId, created.getId()));
                    log.info("Ứng viên userId={} thêm kỹ năng mới '{}' (id={}), chờ admin hậu kiểm",
                            userId, created.getName(), created.getId());
                    return created;
                });
    }

    private static final int MAX_SKILL_NAME_LENGTH = 60;

    // [SỬA] Cập nhật thêm các field mới vào response
    private CandidateProfileResponse mapToProfileResponse(CandidateProfile profile) {
        return CandidateProfileResponse.builder()
                .id(profile.getId())
                .userId(profile.getUserId())
                .fullName(profile.getFullName())
                .avatarUrl(profile.getAvatarUrl())
                .headline(profile.getHeadline())
                .phone(profile.getPhone())
                .emailContact(profile.getEmailContact())
                .gender(profile.getGender())
                .dob(profile.getDob())
                .address(profile.getAddress())
                .websiteUrl(profile.getWebsiteUrl())
                .linkedinUrl(profile.getLinkedinUrl())
                .githubUrl(profile.getGithubUrl())
                .summary(profile.getSummary())
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<CandidateProfileResponse> searchCandidates(String keyword, DomainPageable pageable) {
        DomainPage<CandidateProfile> page = candidateProfileRepository.searchCandidates(keyword, pageable);
        // Kỹ năng của cả trang lấy bằng 1 truy vấn (trước đây 1 truy vấn cho mỗi kỹ năng của mỗi hồ sơ)
        java.util.Map<Long, List<String>> skillsByCandidate = candidateSkillRepository.findSkillNamesByCandidateIds(
                page.getContent().stream().map(CandidateProfile::getId).toList());

        return PageResponse.<CandidateProfileResponse>builder()
                .content(page.getContent().stream().map(profile -> {
                    List<String> skills = skillsByCandidate.getOrDefault(profile.getId(), List.of());

                    // Sử dụng luôn hàm mapToProfileResponse đã được khai báo ở trên
                    CandidateProfileResponse response = mapToProfileResponse(profile);
                    response.setSkills(skills); // Gán thêm list skills
                    return response;
                }).collect(Collectors.toList()))
                .totalElements(page.getTotalElements())
                .totalPages(page.getTotalPages())
                .pageNumber(page.getPageNumber())
                .pageSize(page.getPageSize())
                .build();
    }

    private CvDocumentResponse mapToCvResponse(CvDocument cv) {
        String finalFileName = (cv.getFileName() != null && !cv.getFileName().isEmpty())
                ? cv.getFileName()
                : "CV_Ban_Thao";

        if (finalFileName.equals("CV_Ban_Thao") && cv.getFilePath() != null) {
            String[] parts = cv.getFilePath().split("/");
            finalFileName = parts[parts.length - 1];
        }

        return CvDocumentResponse.builder()
                .id(cv.getId())
                .candidateId(cv.getCandidateId())
                .filePath(cv.getFilePath())
                .fileName(finalFileName)
                .thumbnailPath(cv.getThumbnailPath())
                .digitalPdfPath(cv.getDigitalPdfPath())
                .rawText(cv.getRawText())
                .isGenerated(cv.getIsGenerated())
                .createdAt(cv.getCreatedAt())
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public CvDocumentResponse getCvDetail(Long userId, Long cvId) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));

        CvDocument cv = cvDocumentRepository.findById(cvId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy CV."));

        if (!cv.getCandidateId().equals(profile.getId())) {
            throw new ForbiddenOperationException("Bạn không có quyền truy cập CV này.");
        }

        CvDocumentResponse response = mapToCvResponse(cv);
        response.setUsedInApplications(isUsedInApplications(cvId));
        return response;
    }

    /**
     * Xuất PDF sau khi commit: chạy sớm hơn thì luồng nền có thể đọc phải nội dung cũ. Hàng chờ đầy thì CV vẫn đã lưu,
     * PDF được xuất lại lúc backend khởi động (MissingCvPdfRunner).
     */
    private void exportPdfAfterCommit(Long cvId) {
        Runnable task = () -> {
            try {
                cvDigitalPdfExportRunner.exportAsync(cvId);
            } catch (org.springframework.core.task.TaskRejectedException e) {
                log.warn("Hàng chờ xuất PDF đã đầy, chưa xuất được CV id={}", cvId);
            }
        };
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            task.run();
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                task.run();
            }
        });
    }

    /** CV đã được dùng để nộp đơn (đơn chỉ lưu cv_id, NTD mở đúng CV này). */
    private boolean isUsedInApplications(Long cvId) {
        return !applicationRepository.findByCvId(cvId).isEmpty();
    }

    @Override
    public CvDocumentResponse updateGeneratedCv(Long userId, Long cvId, String rawText) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new IllegalArgumentException("Yêu cầu tạo hồ sơ cá nhân."));

        CvDocument cv = cvDocumentRepository.findById(cvId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy CV."));

        if (!cv.getCandidateId().equals(profile.getId())) {
            throw new ForbiddenOperationException("Bạn không có quyền sửa CV này.");
        }
        // Đơn ứng tuyển chỉ trỏ tới cv_id: sửa CV đã nộp thì NTD thấy nội dung khác lúc ứng tuyển
        if (isUsedInApplications(cvId)) {
            throw new IllegalStateException(
                    "CV này đã được dùng để ứng tuyển nên không sửa được nữa. Hãy lưu thay đổi thành CV mới.");
        }

        requireTemplateAllowed(userId, rawText, cv.getRawText());
        cv.updateRawText(rawText);
        CvDocument saved = cvDocumentRepository.save(cv);

        exportPdfAfterCommit(saved.getId());

        return mapToCvResponse(saved);
    }

    @Override
    public CvDocumentResponse uploadCvThumbnail(Long userId, Long cvId, MultipartFile file) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));

        CvDocument cv = cvDocumentRepository.findById(cvId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy CV."));

        if (!cv.getCandidateId().equals(profile.getId())) {
            throw new ForbiddenOperationException("Bạn không có quyền sửa CV này.");
        }

        String customFileName = cvId + "." + UploadedFiles.requireImage(file);
        String oldThumbnail = cv.getThumbnailPath();

        String savedRelativePath = fileStoragePort.storeFile(file, "cv_thumbnails", String.valueOf(userId), customFileName);
        if (oldThumbnail != null && !oldThumbnail.equals("/uploads/" + savedRelativePath)) {
            UploadedFiles.deleteAfterCommit(fileStoragePort, oldThumbnail);
        }
        String thumbnailPath = "/uploads/" + savedRelativePath;

        cv.updateThumbnail(thumbnailPath);
        return mapToCvResponse(cvDocumentRepository.save(cv));
    }

    @Override
    @Transactional(readOnly = true)
    public List<EducationResponse> getEducationsByUserId(Long userId) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));
        return educationRepository.findByCandidateId(profile.getId()).stream()
                .map(this::mapToEducationResponse)
                .collect(Collectors.toList());
    }

    @Override
    public EducationResponse createEducation(Long userId, EducationRequest request) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));

        Education education = Education.create(profile.getId(), request.getSchoolName());
        education.updateDetails(request.getSchoolName(), request.getMajor(), request.getDegree(),
                request.getStartDate(), request.getEndDate(), request.isCurrent(),
                request.getGpa(), request.getDescription(), request.getDisplayOrder());

        return mapToEducationResponse(educationRepository.save(education));
    }

    @Override
    public EducationResponse updateEducation(Long userId, Long educationId, EducationRequest request) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));

        Education education = educationRepository.findById(educationId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy học vấn."));

        if (!education.getCandidateId().equals(profile.getId())) {
            throw new ForbiddenOperationException("Bạn không có quyền sửa mục học vấn này.");
        }

        education.updateDetails(request.getSchoolName(), request.getMajor(), request.getDegree(),
                request.getStartDate(), request.getEndDate(), request.isCurrent(),
                request.getGpa(), request.getDescription(), request.getDisplayOrder());

        return mapToEducationResponse(educationRepository.save(education));
    }

    @Override
    public void deleteEducation(Long userId, Long educationId) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));

        Education education = educationRepository.findById(educationId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy học vấn."));

        if (!education.getCandidateId().equals(profile.getId())) {
            throw new ForbiddenOperationException("Bạn không có quyền xóa mục học vấn này.");
        }
        educationRepository.deleteById(educationId);
    }

    private EducationResponse mapToEducationResponse(Education e) {
        return EducationResponse.builder()
                .id(e.getId())
                .schoolName(e.getSchoolName())
                .major(e.getMajor())
                .degree(e.getDegree())
                .startDate(e.getStartDate())
                .endDate(e.getEndDate())
                .isCurrent(e.isCurrent())
                .gpa(e.getGpa())
                .description(e.getDescription())
                .displayOrder(e.getDisplayOrder())
                .build();
    }

    // ==========================================
    // CRUD EXPERIENCE
    // ==========================================
    @Override
    @Transactional(readOnly = true)
    public List<ExperienceResponse> getExperiencesByUserId(Long userId) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));
        return experienceRepository.findByCandidateId(profile.getId()).stream()
                .map(this::mapToExperienceResponse)
                .collect(Collectors.toList());
    }

    @Override
    public ExperienceResponse createExperience(Long userId, ExperienceRequest request) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));
        Experience experience = Experience.create(profile.getId(), request.getCompanyName());
        experience.updateDetails(request.getCompanyName(), request.getPosition(), request.getEmploymentType(),
                request.getLocation(), request.getStartDate(), request.getEndDate(), request.isCurrent(),
                request.getDescription(), request.getDisplayOrder());
        return mapToExperienceResponse(experienceRepository.save(experience));
    }

    @Override
    public ExperienceResponse updateExperience(Long userId, Long experienceId, ExperienceRequest request) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));
        Experience experience = experienceRepository.findById(experienceId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy kinh nghiệm làm việc."));
        if (!experience.getCandidateId().equals(profile.getId())) {
            throw new ForbiddenOperationException("Bạn không có quyền sửa mục kinh nghiệm này.");
        }
        experience.updateDetails(request.getCompanyName(), request.getPosition(), request.getEmploymentType(),
                request.getLocation(), request.getStartDate(), request.getEndDate(), request.isCurrent(),
                request.getDescription(), request.getDisplayOrder());
        return mapToExperienceResponse(experienceRepository.save(experience));
    }

    @Override
    public void deleteExperience(Long userId, Long experienceId) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));
        Experience experience = experienceRepository.findById(experienceId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy kinh nghiệm làm việc."));
        if (!experience.getCandidateId().equals(profile.getId())) {
            throw new ForbiddenOperationException("Bạn không có quyền xóa mục kinh nghiệm này.");
        }
        experienceRepository.deleteById(experienceId);
    }

    private ExperienceResponse mapToExperienceResponse(Experience e) {
        return ExperienceResponse.builder()
                .id(e.getId())
                .companyName(e.getCompanyName())
                .position(e.getPosition())
                .employmentType(e.getEmploymentType())
                .location(e.getLocation())
                .startDate(e.getStartDate())
                .endDate(e.getEndDate())
                .isCurrent(e.isCurrent())
                .description(e.getDescription())
                .displayOrder(e.getDisplayOrder())
                .build();
    }

    // ==========================================
    // CRUD PROJECT
    // ==========================================
    @Override
    @Transactional(readOnly = true)
    public List<ProjectResponse> getProjectsByUserId(Long userId) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));
        return projectRepository.findByCandidateId(profile.getId()).stream()
                .map(this::mapToProjectResponse)
                .collect(Collectors.toList());
    }

    @Override
    public ProjectResponse createProject(Long userId, ProjectRequest request) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));
        Project project = Project.create(profile.getId(), request.getProjectName());
        project.updateDetails(request.getProjectName(), request.getRole(), request.getTechStack(),
                request.getProjectUrl(), request.getStartDate(), request.getEndDate(), request.isCurrent(),
                request.getDescription(), request.getDisplayOrder());
        return mapToProjectResponse(projectRepository.save(project));
    }

    @Override
    public ProjectResponse updateProject(Long userId, Long projectId, ProjectRequest request) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));
        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy dự án."));
        if (!project.getCandidateId().equals(profile.getId())) {
            throw new ForbiddenOperationException("Bạn không có quyền sửa mục dự án này.");
        }
        project.updateDetails(request.getProjectName(), request.getRole(), request.getTechStack(),
                request.getProjectUrl(), request.getStartDate(), request.getEndDate(), request.isCurrent(),
                request.getDescription(), request.getDisplayOrder());
        return mapToProjectResponse(projectRepository.save(project));
    }

    @Override
    public void deleteProject(Long userId, Long projectId) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));
        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy dự án."));
        if (!project.getCandidateId().equals(profile.getId())) {
            throw new ForbiddenOperationException("Bạn không có quyền xóa mục dự án này.");
        }
        projectRepository.deleteById(projectId);
    }

    private ProjectResponse mapToProjectResponse(Project p) {
        return ProjectResponse.builder()
                .id(p.getId())
                .projectName(p.getProjectName())
                .role(p.getRole())
                .techStack(p.getTechStack())
                .projectUrl(p.getProjectUrl())
                .startDate(p.getStartDate())
                .endDate(p.getEndDate())
                .isCurrent(p.isCurrent())
                .description(p.getDescription())
                .displayOrder(p.getDisplayOrder())
                .build();
    }

    // ==========================================
    // CRUD CERTIFICATION
    // ==========================================
    @Override
    @Transactional(readOnly = true)
    public List<CertificationResponse> getCertificationsByUserId(Long userId) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));
        return certificationRepository.findByCandidateId(profile.getId()).stream()
                .map(this::mapToCertificationResponse)
                .collect(Collectors.toList());
    }

    @Override
    public CertificationResponse createCertification(Long userId, CertificationRequest request) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));
        Certification cert = Certification.create(profile.getId(), request.getName());
        cert.updateDetails(request.getName(), request.getIssuingOrg(), request.getIssueDate(),
                request.getExpiryDate(), request.getCredentialId(), request.getCredentialUrl(), request.getDisplayOrder());
        return mapToCertificationResponse(certificationRepository.save(cert));
    }

    @Override
    public CertificationResponse updateCertification(Long userId, Long certificationId, CertificationRequest request) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));
        Certification cert = certificationRepository.findById(certificationId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy chứng chỉ."));
        if (!cert.getCandidateId().equals(profile.getId())) {
            throw new ForbiddenOperationException("Bạn không có quyền sửa chứng chỉ này.");
        }
        cert.updateDetails(request.getName(), request.getIssuingOrg(), request.getIssueDate(),
                request.getExpiryDate(), request.getCredentialId(), request.getCredentialUrl(), request.getDisplayOrder());
        return mapToCertificationResponse(certificationRepository.save(cert));
    }

    @Override
    public void deleteCertification(Long userId, Long certificationId) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));
        Certification cert = certificationRepository.findById(certificationId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy chứng chỉ."));
        if (!cert.getCandidateId().equals(profile.getId())) {
            throw new ForbiddenOperationException("Bạn không có quyền xóa chứng chỉ này.");
        }
        certificationRepository.deleteById(certificationId);
    }

    private CertificationResponse mapToCertificationResponse(Certification c) {
        return CertificationResponse.builder()
                .id(c.getId())
                .name(c.getName())
                .issuingOrg(c.getIssuingOrg())
                .issueDate(c.getIssueDate())
                .expiryDate(c.getExpiryDate())
                .credentialId(c.getCredentialId())
                .credentialUrl(c.getCredentialUrl())
                .displayOrder(c.getDisplayOrder())
                .build();
    }

    // ==========================================
    // CRUD ACTIVITY
    // ==========================================
    @Override
    @Transactional(readOnly = true)
    public List<ActivityResponse> getActivitiesByUserId(Long userId) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));
        return activityRepository.findByCandidateId(profile.getId()).stream()
                .map(this::mapToActivityResponse)
                .collect(Collectors.toList());
    }

    @Override
    public ActivityResponse createActivity(Long userId, ActivityRequest request) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));
        Activity activity = Activity.create(profile.getId(), request.getOrganization());
        activity.updateDetails(request.getOrganization(), request.getRole(), request.getStartDate(),
                request.getEndDate(), request.isCurrent(), request.getDescription(), request.getDisplayOrder());
        return mapToActivityResponse(activityRepository.save(activity));
    }

    @Override
    public ActivityResponse updateActivity(Long userId, Long activityId, ActivityRequest request) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));
        Activity activity = activityRepository.findById(activityId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hoạt động."));
        if (!activity.getCandidateId().equals(profile.getId())) {
            throw new ForbiddenOperationException("Bạn không có quyền sửa hoạt động này.");
        }
        activity.updateDetails(request.getOrganization(), request.getRole(), request.getStartDate(),
                request.getEndDate(), request.isCurrent(), request.getDescription(), request.getDisplayOrder());
        return mapToActivityResponse(activityRepository.save(activity));
    }

    @Override
    public void deleteActivity(Long userId, Long activityId) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));
        Activity activity = activityRepository.findById(activityId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hoạt động."));
        if (!activity.getCandidateId().equals(profile.getId())) {
            throw new ForbiddenOperationException("Bạn không có quyền xóa hoạt động này.");
        }
        activityRepository.deleteById(activityId);
    }

    private ActivityResponse mapToActivityResponse(Activity a) {
        return ActivityResponse.builder()
                .id(a.getId())
                .organization(a.getOrganization())
                .role(a.getRole())
                .startDate(a.getStartDate())
                .endDate(a.getEndDate())
                .isCurrent(a.isCurrent())
                .description(a.getDescription())
                .displayOrder(a.getDisplayOrder())
                .build();
    }

    // ==========================================
    // CRUD AWARD
    // ==========================================
    @Override
    @Transactional(readOnly = true)
    public List<AwardResponse> getAwardsByUserId(Long userId) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));
        return awardRepository.findByCandidateId(profile.getId()).stream()
                .map(this::mapToAwardResponse)
                .collect(Collectors.toList());
    }

    @Override
    public AwardResponse createAward(Long userId, AwardRequest request) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));
        Award award = Award.create(profile.getId(), request.getTitle());
        award.updateDetails(request.getTitle(), request.getIssuer(), request.getAwardedDate(),
                request.getDescription(), request.getDisplayOrder());
        return mapToAwardResponse(awardRepository.save(award));
    }

    @Override
    public AwardResponse updateAward(Long userId, Long awardId, AwardRequest request) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));
        Award award = awardRepository.findById(awardId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy giải thưởng."));
        if (!award.getCandidateId().equals(profile.getId())) {
            throw new ForbiddenOperationException("Bạn không có quyền sửa giải thưởng này.");
        }
        award.updateDetails(request.getTitle(), request.getIssuer(), request.getAwardedDate(),
                request.getDescription(), request.getDisplayOrder());
        return mapToAwardResponse(awardRepository.save(award));
    }

    @Override
    public void deleteAward(Long userId, Long awardId) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));
        Award award = awardRepository.findById(awardId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy giải thưởng."));
        if (!award.getCandidateId().equals(profile.getId())) {
            throw new ForbiddenOperationException("Bạn không có quyền xóa giải thưởng này.");
        }
        awardRepository.deleteById(awardId);
    }

    private AwardResponse mapToAwardResponse(Award a) {
        return AwardResponse.builder()
                .id(a.getId())
                .title(a.getTitle())
                .issuer(a.getIssuer())
                .awardedDate(a.getAwardedDate())
                .description(a.getDescription())
                .displayOrder(a.getDisplayOrder())
                .build();
    }

    // ==========================================
    // CRUD HOBBY
    // ==========================================
    @Override
    @Transactional(readOnly = true)
    public List<HobbyResponse> getHobbiesByUserId(Long userId) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));
        return hobbyRepository.findByCandidateId(profile.getId()).stream()
                .map(this::mapToHobbyResponse)
                .collect(Collectors.toList());
    }

    @Override
    public HobbyResponse createHobby(Long userId, HobbyRequest request) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));
        Hobby hobby = Hobby.create(profile.getId(), request.getName());
        hobby.updateDetails(request.getName(), request.getDisplayOrder());
        return mapToHobbyResponse(hobbyRepository.save(hobby));
    }

    @Override
    public HobbyResponse updateHobby(Long userId, Long hobbyId, HobbyRequest request) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));
        Hobby hobby = hobbyRepository.findById(hobbyId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sở thích."));
        if (!hobby.getCandidateId().equals(profile.getId())) {
            throw new ForbiddenOperationException("Bạn không có quyền sửa sở thích này.");
        }
        hobby.updateDetails(request.getName(), request.getDisplayOrder());
        return mapToHobbyResponse(hobbyRepository.save(hobby));
    }

    @Override
    public void deleteHobby(Long userId, Long hobbyId) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));
        Hobby hobby = hobbyRepository.findById(hobbyId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sở thích."));
        if (!hobby.getCandidateId().equals(profile.getId())) {
            throw new ForbiddenOperationException("Bạn không có quyền xóa sở thích này.");
        }
        hobbyRepository.deleteById(hobbyId);
    }

    private HobbyResponse mapToHobbyResponse(Hobby h) {
        return HobbyResponse.builder()
                .id(h.getId())
                .name(h.getName())
                .displayOrder(h.getDisplayOrder())
                .build();
    }

    // ==========================================
    // CRUD LANGUAGE
    // ==========================================
    @Override
    @Transactional(readOnly = true)
    public List<LanguageResponse> getLanguagesByUserId(Long userId) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));
        List<Language> languages = languageRepository.findByCandidateId(profile.getId());
        java.util.Map<Long, ReferenceValue> catalog = referenceValueRepository.findAllByIds(
                languages.stream().map(Language::getLanguageId).collect(Collectors.toSet()));
        return languages.stream()
                .map(l -> mapToLanguageResponse(l, catalog.get(l.getLanguageId())))
                .collect(Collectors.toList());
    }

    @Override
    public LanguageResponse createLanguage(Long userId, LanguageRequest request) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));

        ReferenceValue languageRef = referenceValueRepository.findById(request.getLanguageId())
                .orElseThrow(() -> new IllegalArgumentException("Ngôn ngữ không hợp lệ."));
        if (!ReferenceValueType.LANGUAGE.equalsIgnoreCase(languageRef.getType())) {
            throw new IllegalArgumentException("ReferenceValue này không thuộc type LANGUAGE.");
        }

        requireLanguageNotAdded(profile.getId(), languageRef, null);
        Language language = Language.create(
                profile.getId(), request.getLanguageId(), request.getProficiency(), request.getDisplayOrder()
        );
        return mapToLanguageResponse(languageRepository.save(language));
    }

    @Override
    public LanguageResponse updateLanguage(Long userId, Long languageId, LanguageRequest request) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));
        Language language = languageRepository.findById(languageId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy ngoại ngữ."));
        if (!language.getCandidateId().equals(profile.getId())) {
            throw new ForbiddenOperationException("Bạn không có quyền sửa ngoại ngữ này.");
        }

        ReferenceValue languageRef = referenceValueRepository.findById(request.getLanguageId())
                .orElseThrow(() -> new IllegalArgumentException("Ngôn ngữ không hợp lệ."));
        if (!ReferenceValueType.LANGUAGE.equalsIgnoreCase(languageRef.getType())) {
            throw new IllegalArgumentException("ReferenceValue này không thuộc type LANGUAGE.");
        }

        requireLanguageNotAdded(profile.getId(), languageRef, languageId);
        language.changeLanguage(request.getLanguageId());
        language.changeProficiency(request.getProficiency());
        language.changeDisplayOrder(request.getDisplayOrder());

        return mapToLanguageResponse(languageRepository.save(language));
    }

    /** Mỗi ngoại ngữ chỉ có một dòng trong hồ sơ; exceptId là dòng đang sửa. */
    private void requireLanguageNotAdded(Long candidateId, ReferenceValue languageRef, Long exceptId) {
        boolean added = languageRepository.findByCandidateId(candidateId).stream()
                .anyMatch(l -> l.getLanguageId().equals(languageRef.getId()) && !l.getId().equals(exceptId));
        if (added) {
            throw new IllegalStateException("Ngoại ngữ '" + languageRef.getName() + "' đã có trong hồ sơ.");
        }
    }

    @Override
    public void deleteLanguage(Long userId, Long languageId) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));
        Language language = languageRepository.findById(languageId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy ngoại ngữ."));
        if (!language.getCandidateId().equals(profile.getId())) {
            throw new ForbiddenOperationException("Bạn không có quyền xóa ngoại ngữ này.");
        }
        languageRepository.deleteById(languageId);
    }

    private LanguageResponse mapToLanguageResponse(Language l) {
        return mapToLanguageResponse(l, referenceValueRepository.findById(l.getLanguageId()).orElse(null));
    }

    private LanguageResponse mapToLanguageResponse(Language l, ReferenceValue language) {
        String languageName = language != null ? language.getName() : "Không xác định";

        return LanguageResponse.builder()
                .id(l.getId())
                .languageId(l.getLanguageId())
                .languageName(languageName)
                .proficiency(l.getProficiency())
                .displayOrder(l.getDisplayOrder())
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public List<ReferenceValueResponse> searchReferenceValues(String type, String keyword) {
        return referenceValueRepository.searchByTypeAndKeyword(type, keyword == null ? "" : keyword).stream()
                .map(rv -> ReferenceValueResponse.builder()
                        .id(rv.getId())
                        .type(rv.getType())
                        .name(rv.getName())
                        .build())
                .collect(Collectors.toList());
    }

    @Override
    public SuggestionResponse suggestReferenceValue(Long userId, SuggestionRequest request) {
        // Ứng viên chỉ còn đề xuất THÊM ngôn ngữ. Kỹ năng mới được thêm thẳng vào hồ sơ (admin hậu kiểm),
        // còn sửa/xoá giá trị dùng chung do admin làm trực tiếp ở trang danh mục.
        if (parseRequestType(request.getRequestType()) != SuggestionType.CREATE) {
            throw new IllegalArgumentException("Chỉ có thể đề xuất thêm giá trị mới.");
        }
        if (!ReferenceValueType.LANGUAGE.equalsIgnoreCase(request.getType())) {
            throw new IllegalArgumentException("Kỹ năng mới được thêm trực tiếp trong hồ sơ, không cần gửi đề xuất.");
        }
        return handleCreateSuggestion(userId, request);
    }

    @Override
    @Transactional(readOnly = true)
    public List<SuggestionResponse> getMySuggestions(Long userId) {
        return referenceValueSuggestionRepository.findByRequestedByUserId(userId).stream()
                .map(this::mapToSuggestionResponse)
                .collect(Collectors.toList());
    }

    private SuggestionResponse handleCreateSuggestion(Long userId, SuggestionRequest request) {
        Optional<ReferenceValue> existing = referenceValueRepository
                .findByTypeAndNameIgnoreCase(request.getType(), request.getName());
        if (existing.isPresent()) {
            throw new IllegalArgumentException("'" + request.getName() + "' đã tồn tại trong hệ thống, không cần đề xuất.");
        }
        boolean alreadyPending = referenceValueSuggestionRepository.findByRequestedByUserId(userId).stream()
                .anyMatch(s -> s.getStatus() == SuggestionStatus.PENDING
                        && s.getType().equalsIgnoreCase(request.getType())
                        && s.getName().equalsIgnoreCase(request.getName().trim()));
        if (alreadyPending) {
            throw new IllegalStateException("Bạn đã gửi đề xuất '" + request.getName().trim() + "', đang chờ admin duyệt.");
        }
        ReferenceValueSuggestion suggestion = referenceValueSuggestionRepository.save(
                ReferenceValueSuggestion.createNew(request.getType(), request.getName(), userId)
        );
        return mapToSuggestionResponse(suggestion);
    }

    private SuggestionType parseRequestType(String raw) {
        if (raw == null || raw.isBlank()) {
            return SuggestionType.CREATE; // tương thích ngược request cũ chưa gửi field này
        }
        try {
            return SuggestionType.valueOf(raw.trim().toUpperCase());
        } catch (Exception e) {
            throw new IllegalArgumentException("Loại đề xuất không hợp lệ.");
        }
    }

    private SuggestionResponse mapToSuggestionResponse(ReferenceValueSuggestion s) {
        return SuggestionResponse.builder()
                .id(s.getId())
                .type(s.getType())
                .name(s.getName())
                .requestedByUserId(s.getRequestedByUserId())
                .requestType(s.getRequestType())
                .targetReferenceValueId(s.getTargetReferenceValueId())
                .status(s.getStatus())
                .reviewedByAdminId(s.getReviewedByAdminId())
                .reviewNote(s.getReviewNote())
                .createdAt(s.getCreatedAt())
                .reviewedAt(s.getReviewedAt())
                .build();
    }

    @Override
    @Transactional
    public List<ProfileLayoutItemResponse> getProfileLayout(Long userId) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));

        return layoutOrDefault(profile.getId()).stream()
                .sorted(Comparator.comparingInt(CandidateProfileLayout::getPosition))
                .map(this::mapToLayoutResponse)
                .collect(Collectors.toList());
    }

    @Override
    public List<ProfileLayoutItemResponse> reorderProfileLayout(Long userId, ProfileLayoutReorderRequest request) {
        userRepository.lockById(userId);
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));

        List<CandidateProfileLayout> layouts = layoutOrDefault(profile.getId());
        Map<BlockType, CandidateProfileLayout> byType = layouts.stream()
                .collect(Collectors.toMap(CandidateProfileLayout::getBlockType, l -> l));

        for (LayoutPositionItem item : request.getItems()) {
            BlockType type = parseBlockType(item.getBlockType());
            CandidateProfileLayout layout = byType.get(type);
            if (layout == null) {
                throw new IllegalArgumentException("Block không hợp lệ: " + item.getBlockType());
            }
            layout.reorder(item.getPosition());
        }

        List<CandidateProfileLayout> saved = candidateProfileLayoutRepository.saveAll(layouts);
        return saved.stream()
                .sorted(Comparator.comparingInt(CandidateProfileLayout::getPosition))
                .map(this::mapToLayoutResponse)
                .collect(Collectors.toList());
    }

    @Override
    public ProfileLayoutItemResponse toggleBlockVisibility(Long userId, String blockType, boolean visible) {
        userRepository.lockById(userId);
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ ứng viên."));

        BlockType type = parseBlockType(blockType);
        List<CandidateProfileLayout> layouts = layoutOrDefault(profile.getId());
        CandidateProfileLayout target = layouts.stream()
                .filter(l -> l.getBlockType() == type)
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Block không hợp lệ: " + blockType));

        target.toggleVisibility(visible);
        candidateProfileLayoutRepository.saveAll(layouts); // lần đầu chưa có dòng nào thì lưu đủ cả bộ
        return mapToLayoutResponse(target);
    }

    /**
     * Bố cục đã lưu, chưa lưu lần nào thì trả bố cục mặc định (chưa có id). Chỉ đọc: trước đây GET lần đầu tự ghi
     * nên nhiều request cùng lúc bị deadlock. Chỗ nào ghi thì khoá dòng user trước.
     */
    private List<CandidateProfileLayout> layoutOrDefault(Long candidateId) {
        List<CandidateProfileLayout> saved = candidateProfileLayoutRepository.findByCandidateId(candidateId);
        return saved.isEmpty() ? CandidateProfileLayout.defaultFor(candidateId) : saved;
    }

    private BlockType parseBlockType(String raw) {
        try {
            return BlockType.valueOf(raw.trim().toUpperCase());
        } catch (Exception e) {
            throw new IllegalArgumentException("Loại mục hồ sơ không hợp lệ.");
        }
    }

    private ProfileLayoutItemResponse mapToLayoutResponse(CandidateProfileLayout layout) {
        return ProfileLayoutItemResponse.builder()
                .blockType(layout.getBlockType().name())
                .position(layout.getPosition())
                .visible(layout.isVisible())
                .repeatable(layout.getBlockType().isRepeatable())
                .build();
    }

    @Override
    @Transactional
    public CandidateProfileFullResponse getFullProfile(Long userId) {
        return CandidateProfileFullResponse.builder()
                .layout(getProfileLayout(userId))
                .profile(getProfileByUserId(userId))
                .activities(getActivitiesByUserId(userId))
                .awards(getAwardsByUserId(userId))
                .skills(getSkillsByUserId(userId))
                .certifications(getCertificationsByUserId(userId))
                .educations(getEducationsByUserId(userId))
                .experiences(getExperiencesByUserId(userId))
                .hobbies(getHobbiesByUserId(userId))
                .languages(getLanguagesByUserId(userId))
                .projects(getProjectsByUserId(userId))
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public java.util.Map<Long, CandidateProfileFullResponse> getProfilesForMatching(java.util.Collection<Long> userIds) {
        if (userIds == null || userIds.isEmpty()) {
            return java.util.Map.of();
        }
        java.util.Map<Long, CandidateProfile> byUserId = candidateProfileRepository.findAllByUserIds(userIds);
        if (byUserId.isEmpty()) {
            return java.util.Map.of();
        }
        List<Long> profileIds = byUserId.values().stream().map(CandidateProfile::getId).toList();

        java.util.Map<Long, List<String>> skills = candidateSkillRepository.findSkillNamesByCandidateIds(profileIds);
        java.util.Map<Long, List<Experience>> experiences = experienceRepository.findByCandidateIds(profileIds).stream()
                .collect(Collectors.groupingBy(Experience::getCandidateId));
        java.util.Map<Long, List<Project>> projects = projectRepository.findByCandidateIds(profileIds).stream()
                .collect(Collectors.groupingBy(Project::getCandidateId));
        java.util.Map<Long, List<Education>> educations = educationRepository.findByCandidateIds(profileIds).stream()
                .collect(Collectors.groupingBy(Education::getCandidateId));
        java.util.Map<Long, List<Certification>> certifications = certificationRepository.findByCandidateIds(profileIds).stream()
                .collect(Collectors.groupingBy(Certification::getCandidateId));
        List<Language> allLanguages = languageRepository.findByCandidateIds(profileIds);
        java.util.Map<Long, ReferenceValue> languageCatalog = referenceValueRepository.findAllByIds(
                allLanguages.stream().map(Language::getLanguageId).collect(Collectors.toSet()));
        java.util.Map<Long, List<Language>> languages = allLanguages.stream()
                .collect(Collectors.groupingBy(Language::getCandidateId));

        java.util.Map<Long, CandidateProfileFullResponse> result = new java.util.HashMap<>();
        byUserId.forEach((userId, profile) -> {
            Long pid = profile.getId();
            result.put(userId, CandidateProfileFullResponse.builder()
                    .profile(mapToProfileResponse(profile))
                    .skills(skills.getOrDefault(pid, List.of()).stream()
                            .map(name -> CandidateSkillResponse.builder().skillName(name).build())
                            .collect(Collectors.toList()))
                    .experiences(experiences.getOrDefault(pid, List.of()).stream()
                            .map(this::mapToExperienceResponse).collect(Collectors.toList()))
                    .projects(projects.getOrDefault(pid, List.of()).stream()
                            .map(this::mapToProjectResponse).collect(Collectors.toList()))
                    .educations(educations.getOrDefault(pid, List.of()).stream()
                            .map(this::mapToEducationResponse).collect(Collectors.toList()))
                    .certifications(certifications.getOrDefault(pid, List.of()).stream()
                            .map(this::mapToCertificationResponse).collect(Collectors.toList()))
                    .languages(languages.getOrDefault(pid, List.of()).stream()
                            .map(l -> mapToLanguageResponse(l, languageCatalog.get(l.getLanguageId())))
                            .collect(Collectors.toList()))
                    .build());
        });
        return result;
    }

    @Override
    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.NOT_SUPPORTED)
    public ParsedCvResponse extractCvFromFile(Long userId, MultipartFile file, CvParsingMode mode) {
        log.info("userId={} yêu cầu trích xuất dữ liệu từ file CV (llm={})", userId, mode.apiValue());
        // Không check profile tồn tại — bước này chỉ để prefill, chưa ghi DB,
        // nên cho phép dùng cả khi user chưa tạo hồ sơ (vd lần đầu vào CV Builder).
        return cvParsingPort.extractCv(file, mode);
    }

    @Override
    @Transactional(readOnly = true)
    public CvDigitalImportResponse importCvFromDigitalPdf(Long userId, MultipartFile file) {
        log.info("userId={} yêu cầu khôi phục CV từ file PDF số: {}", userId, file.getOriginalFilename());
        try {
            CvPdfImportPort.EmbeddedCvJson embedded = cvPdfImportPort.extractEmbeddedCvJson(file.getBytes());
            return CvDigitalImportResponse.builder()
                    .rawText(embedded.json())
                    .source(embedded.source().name())
                    .embeddedFileName(embedded.fileName())
                    .build();
        } catch (IOException e) {
            throw new CvPdfImportException("Không thể đọc file đã tải lên.", e);
        }
    }
}