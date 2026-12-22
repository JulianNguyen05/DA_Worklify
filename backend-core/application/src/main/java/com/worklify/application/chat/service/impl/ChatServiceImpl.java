package com.worklify.application.chat.service.impl;

import com.worklify.application.candidate.dto.CandidateProfileFullResponse;
import com.worklify.application.candidate.dto.CandidateSkillResponse;
import com.worklify.application.candidate.dto.ExperienceResponse;
import com.worklify.application.candidate.service.CandidateService;
import com.worklify.application.chat.dto.ChatAnalysis;
import com.worklify.application.chat.dto.ChatConversationResponse;
import com.worklify.application.chat.dto.ChatJobCard;
import com.worklify.application.chat.dto.ChatMessageRequest;
import com.worklify.application.chat.dto.ChatMessageResponse;
import com.worklify.application.chat.dto.ChatReplyRequest;
import com.worklify.application.chat.port.ChatAgentPort;
import com.worklify.application.chat.service.ChatService;
import com.worklify.application.chat.service.ChatStreamListener;
import com.worklify.application.common.dto.PageResponse;
import com.worklify.application.common.exception.AiServiceException;
import com.worklify.application.common.exception.ForbiddenOperationException;
import com.worklify.application.common.exception.ResourceNotFoundException;
import com.worklify.application.job.dto.JobPostingResponse;
import com.worklify.application.job.service.JobService;
import com.worklify.application.subscription.PlanFeature;
import com.worklify.application.subscription.PlanGuard;
import com.worklify.domain.auth.model.Role;
import com.worklify.domain.auth.model.User;
import com.worklify.domain.auth.repository.UserRepository;
import com.worklify.domain.chat.model.ChatConversation;
import com.worklify.domain.chat.model.ChatMessage;
import com.worklify.domain.chat.model.ChatSender;
import com.worklify.domain.chat.repository.ChatConversationRepository;
import com.worklify.domain.chat.repository.ChatMessageRepository;
import com.worklify.domain.common.DomainPage;
import com.worklify.domain.common.SearchPageable;
import com.worklify.domain.employer.model.CompanyProfile;
import com.worklify.domain.employer.repository.CompanyProfileRepository;
import com.worklify.domain.job.model.JobIndustry;
import com.worklify.domain.job.model.JobPosting;
import com.worklify.domain.job.model.JobSearchFilter;
import com.worklify.domain.job.repository.JobPostingRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.concurrent.Semaphore;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Chatbot: kiểm tra quyền + hạn mức gói → backend-ml đọc ý định câu hỏi → tra tin tuyển dụng thật nếu là câu
 * tìm việc → LLM viết câu trả lời (đẩy dần ra client) → lưu câu hỏi và câu trả lời vào lịch sử.
 *
 * Cố ý không có @Transactional: một lượt chat kéo dài 25-60 giây chờ LLM, không giữ transaction/kết nối DB
 * suốt thời gian đó. Mỗi lần ghi (cuộc trò chuyện, cặp tin nhắn) tự commit ở repository.
 * Ollama chạy bằng CPU và dùng chung với agent gợi ý sửa CV, nên giới hạn số lượt chat chạy cùng lúc;
 * vượt thì báo bận ngay (503) thay vì để người dùng chờ trong hàng đợi.
 */
@Slf4j
@Service
public class ChatServiceImpl implements ChatService {

    static final int MAX_JOBS = 5;
    static final int CANDIDATES_PER_KEYWORD = 10;
    static final int HISTORY_TURNS = 6;
    static final int MAX_KEYWORDS = 3;
    static final int MAX_PROFILE_SKILLS = 3;
    static final int MAX_PAGE_SIZE = 50;

    private static final Map<String, String> WORK_TYPE_LABEL = Map.of(
            "FULL_TIME", "toàn thời gian", "PART_TIME", "bán thời gian",
            "INTERNSHIP", "thực tập", "REMOTE", "từ xa");

    private final UserRepository userRepository;
    private final ChatConversationRepository conversationRepository;
    private final ChatMessageRepository messageRepository;
    private final JobPostingRepository jobPostingRepository;
    private final CompanyProfileRepository companyProfileRepository;
    private final JobService jobService;
    private final CandidateService candidateService;
    private final PlanGuard planGuard;
    private final ChatAgentPort chatAgentPort;
    private final Semaphore slots;

    public ChatServiceImpl(UserRepository userRepository,
                           ChatConversationRepository conversationRepository,
                           ChatMessageRepository messageRepository,
                           JobPostingRepository jobPostingRepository,
                           CompanyProfileRepository companyProfileRepository,
                           JobService jobService,
                           CandidateService candidateService,
                           PlanGuard planGuard,
                           ChatAgentPort chatAgentPort,
                           @Value("${worklify.chat.max-concurrent:2}") int maxConcurrent) {
        this.userRepository = userRepository;
        this.conversationRepository = conversationRepository;
        this.messageRepository = messageRepository;
        this.jobPostingRepository = jobPostingRepository;
        this.companyProfileRepository = companyProfileRepository;
        this.jobService = jobService;
        this.candidateService = candidateService;
        this.planGuard = planGuard;
        this.chatAgentPort = chatAgentPort;
        this.slots = new Semaphore(Math.max(1, maxConcurrent));
    }

    // ---------------------------------------------------------------------
    // Một lượt chat
    // ---------------------------------------------------------------------

    @Override
    public void chat(String email, ChatMessageRequest request, ChatStreamListener listener) {
        User user = requireChatUser(email);
        // Kiểm tra nội dung trước khi giữ lượt (ném IllegalArgumentException -> 400)
        ChatMessage question = ChatMessage.fromUser(null, request.getMessage());

        ChatConversation existing = request.getConversationId() == null ? null
                : requireOwnConversation(user, request.getConversationId());
        List<ChatMessage> history = existing == null ? List.of()
                : messageRepository.findRecent(existing.getId(), HISTORY_TURNS);

        if (!slots.tryAcquire()) {
            throw new AiServiceException("Trợ lý AI đang bận trả lời người khác, vui lòng thử lại sau ít phút.");
        }
        PlanFeature feature = PlanFeature.chatbotFor(user.getRole());
        boolean quotaReserved = false;
        String quotaPeriod = null;
        ChatConversation created = null;
        boolean started = false;
        boolean saved = false;
        StringBuilder answer = new StringBuilder();
        try {
            quotaPeriod = planGuard.reserveMonthlyUse(user.getId(), feature);
            quotaReserved = true;

            ChatAnalysis analysis = analyze(question.getContent(), user.getRole());
            CandidateProfileFullResponse profile = ChatAnalysis.PROFILE_MATCH.equals(analysis.getIntent())
                    ? loadProfile(user.getId()) : null;
            JobLookup lookup = lookupJobs(analysis, profile);

            ChatConversation conversation = existing;
            if (conversation == null) {
                conversation = created = conversationRepository.save(ChatConversation.start(user.getId(), question.getContent()));
            }

            listener.onStart(conversation.getId(), conversation.getTitle(), lookup.cards());
            started = true;

            chatAgentPort.streamReply(ChatReplyRequest.builder()
                    .role(user.getRole().name())
                    .message(question.getContent())
                    .history(history.stream()
                            .map(m -> new ChatReplyRequest.Turn(m.getSender().name(), m.getContent()))
                            .toList())
                    .intent(analysis.getIntent())
                    .jobSearchPerformed(lookup.performed())
                    .searchSummary(lookup.summary())
                    .jobs(lookup.cards().stream().map(ChatServiceImpl::toReplyJob).toList())
                    .profile(profile == null ? null : toReplyProfile(profile))
                    .build(), delta -> {
                answer.append(delta);
                listener.onDelta(delta);
            });

            if (answer.toString().isBlank()) {
                throw new AiServiceException("Trợ lý AI không đưa ra được câu trả lời, vui lòng hỏi lại.");
            }
            Long conversationId = conversation.getId();
            List<ChatMessage> pair = messageRepository.saveAll(List.of(
                    ChatMessage.fromUser(conversationId, question.getContent()),
                    ChatMessage.fromAssistant(conversationId, answer.toString(),
                            lookup.cards().stream().map(ChatJobCard::getId).toList())));
            conversation.touch();
            conversationRepository.save(conversation);
            saved = true;
            listener.onDone(pair.get(pair.size() - 1).getId());
        } catch (RuntimeException e) {
            if (saved) {
                // Đã lưu xong, chỉ là không gửi được sự kiện cuối (client đã đóng kết nối)
                log.debug("Không gửi được sự kiện kết thúc chat: {}", e.getMessage());
                return;
            }
            // Chỉ tính lượt khi người dùng đã nhận được câu trả lời (dù dừng giữa chừng)
            if (quotaReserved && answer.isEmpty()) {
                planGuard.releaseMonthlyUse(user.getId(), feature, quotaPeriod);
            }
            if (created != null) {
                // Cuộc trò chuyện mới mà lượt đầu thất bại -> không để lại cuộc trò chuyện rỗng
                conversationRepository.deleteWithMessages(created.getId());
            }
            if (!started) {
                throw e;
            }
            log.warn("Lượt chat của userId={} bị gián đoạn: {}", user.getId(), e.getMessage());
            try {
                listener.onError(e instanceof AiServiceException ? e.getMessage()
                        : "Trợ lý AI bị gián đoạn, vui lòng thử lại.");
            } catch (RuntimeException ignored) {
                // client đã đóng kết nối (bấm Dừng / đóng tab)
            }
        } finally {
            slots.release();
        }
    }

    private ChatAnalysis analyze(String message, Role role) {
        try {
            ChatAnalysis analysis = chatAgentPort.analyze(message, role.name());
            return analysis != null && analysis.getIntent() != null ? analysis : ChatAnalysis.guide();
        } catch (AiServiceException e) {
            // Không đọc được ý định thì vẫn trả lời như câu hỏi hướng dẫn; lỗi LLM thật sẽ lộ ở bước sau
            log.warn("Không phân tích được câu hỏi chatbot: {}", e.getMessage());
            return ChatAnalysis.guide();
        }
    }

    record JobLookup(boolean performed, String summary, List<ChatJobCard> cards) {
        static JobLookup none() {
            return new JobLookup(false, null, List.of());
        }
    }

    /** Tra tin thật theo bộ lọc; mỗi từ khoá một lần tìm, gộp lại tối đa MAX_JOBS tin không trùng. */
    JobLookup lookupJobs(ChatAnalysis analysis, CandidateProfileFullResponse profile) {
        String intent = analysis.getIntent();
        if (!ChatAnalysis.JOB_SEARCH.equals(intent) && !ChatAnalysis.PROFILE_MATCH.equals(intent)) {
            return JobLookup.none();
        }
        List<String> keywords = new ArrayList<>(nullSafe(analysis.getKeywords()));
        if (ChatAnalysis.PROFILE_MATCH.equals(intent) && keywords.isEmpty() && profile != null) {
            keywords.addAll(collectSkills(profile).stream().limit(MAX_PROFILE_SKILLS).toList());
        }
        keywords = keywords.stream().filter(k -> k != null && !k.isBlank()).distinct().limit(MAX_KEYWORDS).toList();

        Integer min = analysis.getSalaryMin();
        Integer max = analysis.getSalaryMax();
        if (min != null && max != null && min > max) {
            Integer t = min;
            min = max;
            max = t;
        }
        String industry = industryOf(analysis);
        Map<Long, JobPostingResponse> found = new LinkedHashMap<>();
        List<String> searchKeywords = keywords.isEmpty() ? java.util.Collections.singletonList(null) : keywords;
        for (String keyword : searchKeywords) {
            JobSearchFilter filter = new JobSearchFilter(keyword, analysis.getLocation(), analysis.getWorkType(), min, max, industry);
            for (JobPostingResponse job : jobService.searchJobs(filter, new SearchPageable(0, CANDIDATES_PER_KEYWORD)).getContent()) {
                found.putIfAbsent(job.getId(), job);
            }
        }
        List<ChatJobCard> cards = rank(found.values(), keywords).stream()
                .limit(MAX_JOBS).map(ChatServiceImpl::toCard).toList();
        return new JobLookup(true, describeSearch(keywords, industry, analysis.getLocation(), analysis.getWorkType(), min, max), cards);
    }

    /** Lĩnh vực backend-ml trả về; giá trị ngoài danh sách (lệch phiên bản) thì bỏ, không làm hỏng lượt chat. */
    static String industryOf(ChatAnalysis analysis) {
        try {
            return JobIndustry.normalize(analysis.getIndustry());
        } catch (IllegalArgumentException e) {
            log.warn("Bỏ lĩnh vực không có trong danh sách từ backend-ml: {}", analysis.getIndustry());
            return null;
        }
    }

    /**
     * Tìm theo từng từ khoá khớp cả mô tả tin, nên "Backend" có thể ra tin Frontend có nhắc tới backend.
     * Xếp hạng: từ khoá nằm trong tiêu đề được 2 điểm, chỉ nằm trong mô tả/yêu cầu được 1 điểm, cộng qua các từ khoá.
     * Có tin khớp từ khoá ngay ở tiêu đề thì chỉ giữ các tin như vậy. Bằng điểm thì giữ thứ tự gốc (mới đăng trước).
     */
    static List<JobPostingResponse> rank(java.util.Collection<JobPostingResponse> jobs, List<String> keywords) {
        if (keywords.isEmpty()) {
            return new ArrayList<>(jobs);
        }
        List<String> keys = keywords.stream().map(ChatServiceImpl::fold).toList();
        Map<JobPostingResponse, int[]> scores = new LinkedHashMap<>(); // [điểm, số từ khoá khớp tiêu đề]
        for (JobPostingResponse job : jobs) {
            String title = fold(job.getTitle());
            String body = fold(job.getDescription()) + " " + fold(job.getRequirements());
            int score = 0;
            int titleHits = 0;
            for (String key : keys) {
                if (title.contains(key)) {
                    score += 2;
                    titleHits++;
                } else if (body.contains(key)) {
                    score += 1;
                }
            }
            scores.put(job, new int[]{score, titleHits});
        }
        boolean anyTitleHit = scores.values().stream().anyMatch(v -> v[1] > 0);
        return scores.entrySet().stream()
                .filter(e -> !anyTitleHit || e.getValue()[1] > 0)
                .sorted((a, b) -> Integer.compare(b.getValue()[0], a.getValue()[0]))
                .map(Map.Entry::getKey)
                .toList();
    }

    /** Chữ thường, bỏ dấu tiếng Việt, để so khớp giống MySQL (utf8mb4_unicode_ci). */
    static String fold(String text) {
        if (text == null) return "";
        String lower = text.toLowerCase(java.util.Locale.ROOT).replace('đ', 'd');
        return java.text.Normalizer.normalize(lower, java.text.Normalizer.Form.NFD).replaceAll("\\p{M}+", "");
    }

    static String describeSearch(List<String> keywords, String industry, String location, String workType,
                                 Integer min, Integer max) {
        List<String> parts = new ArrayList<>();
        if (!keywords.isEmpty()) parts.add(String.join(" / ", keywords));
        if (industry != null) parts.add("ngành " + industry);
        if (location != null) parts.add(location);
        if (workType != null) parts.add(WORK_TYPE_LABEL.getOrDefault(workType, workType));
        if (min != null && max != null) parts.add("lương " + min + "-" + max + " triệu");
        else if (min != null) parts.add("lương từ " + min + " triệu");
        else if (max != null) parts.add("lương đến " + max + " triệu");
        return parts.isEmpty() ? "các tin mới nhất" : String.join(", ", parts);
    }

    private CandidateProfileFullResponse loadProfile(Long userId) {
        try {
            return candidateService.getFullProfile(userId);
        } catch (RuntimeException e) {
            log.debug("Ứng viên {} chưa có hồ sơ để gợi ý việc: {}", userId, e.getMessage());
            return null;
        }
    }

    // ---------------------------------------------------------------------
    // Lịch sử
    // ---------------------------------------------------------------------

    @Override
    public PageResponse<ChatConversationResponse> listConversations(String email, int page, int size) {
        User user = requireChatUser(email);
        DomainPage<ChatConversation> result = conversationRepository.findByUserId(user.getId(),
                new SearchPageable(Math.max(page, 0), Math.min(Math.max(size, 1), MAX_PAGE_SIZE)));
        return PageResponse.<ChatConversationResponse>builder()
                .content(result.getContent().stream().map(c -> ChatConversationResponse.builder()
                        .id(c.getId()).title(c.getTitle())
                        .createdAt(c.getCreatedAt()).updatedAt(c.getUpdatedAt()).build()).toList())
                .totalElements(result.getTotalElements())
                .totalPages(result.getTotalPages())
                .pageNumber(result.getPageNumber())
                .pageSize(result.getPageSize())
                .build();
    }

    @Override
    public List<ChatMessageResponse> getMessages(String email, Long conversationId) {
        User user = requireChatUser(email);
        ChatConversation conversation = requireOwnConversation(user, conversationId);
        List<ChatMessage> messages = messageRepository.findByConversationId(conversation.getId());

        // Tra mọi tin được nhắc trong cuộc trò chuyện bằng 2 truy vấn (tin + công ty)
        Set<Long> jobIds = messages.stream().flatMap(m -> nullSafe(m.getJobIds()).stream())
                .collect(Collectors.toCollection(LinkedHashSet::new));
        Map<Long, JobPosting> jobs = jobIds.isEmpty() ? Map.of() : jobPostingRepository.findAllByIds(jobIds);
        Set<Long> companyIds = jobs.values().stream().map(JobPosting::getCompanyId)
                .filter(Objects::nonNull).collect(Collectors.toSet());
        Map<Long, CompanyProfile> companies = companyIds.isEmpty() ? Map.of()
                : companyProfileRepository.findAllByIds(companyIds);
        LocalDateTime now = LocalDateTime.now();

        return messages.stream().map(m -> ChatMessageResponse.builder()
                .id(m.getId())
                .sender(m.getSender().name())
                .content(m.getContent())
                .createdAt(m.getCreatedAt())
                .jobs(m.getSender() != ChatSender.ASSISTANT ? List.of() : nullSafe(m.getJobIds()).stream()
                        .map(jobs::get)
                        .filter(Objects::nonNull)
                        .map(j -> toCard(j, companies.get(j.getCompanyId()), now))
                        .toList())
                .build()).toList();
    }

    @Override
    public void deleteConversation(String email, Long conversationId) {
        User user = requireChatUser(email);
        requireOwnConversation(user, conversationId);
        conversationRepository.deleteWithMessages(conversationId);
    }

    // ---------------------------------------------------------------------

    private User requireChatUser(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản."));
        if (user.getRole() != Role.CANDIDATE && user.getRole() != Role.EMPLOYER) {
            throw new ForbiddenOperationException("Chatbot chỉ dành cho ứng viên và nhà tuyển dụng.");
        }
        return user;
    }

    private ChatConversation requireOwnConversation(User user, Long conversationId) {
        return conversationRepository.findById(conversationId)
                .filter(c -> c.isOwnedBy(user.getId()))
                // Không tiết lộ cuộc trò chuyện của người khác có tồn tại hay không
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy cuộc trò chuyện."));
    }

    private static ChatJobCard toCard(JobPostingResponse job) {
        return ChatJobCard.builder()
                .id(job.getId())
                .title(job.getTitle())
                .companyName(job.getCompanyName())
                .logoUrl(job.getLogoUrl())
                .location(job.getLocation())
                .salaryRange(job.getSalaryRange())
                .workType(job.getWorkType())
                .openForApplications(true)
                .build();
    }

    private static ChatJobCard toCard(JobPosting job, CompanyProfile company, LocalDateTime now) {
        return ChatJobCard.builder()
                .id(job.getId())
                .title(job.getTitle())
                .companyName(company != null ? company.getCompanyName() : null)
                .logoUrl(company != null ? company.getLogoUrl() : null)
                .location(job.getLocation())
                .salaryRange(job.getSalaryRange())
                .workType(job.getWorkType())
                .openForApplications(job.isOpenForApplications(now))
                .build();
    }

    private static ChatReplyRequest.Job toReplyJob(ChatJobCard card) {
        return ChatReplyRequest.Job.builder()
                .id(card.getId())
                .title(card.getTitle())
                .companyName(card.getCompanyName())
                .location(card.getLocation())
                .salaryRange(card.getSalaryRange())
                .workType(card.getWorkType())
                .build();
    }

    private static ChatReplyRequest.Profile toReplyProfile(CandidateProfileFullResponse profile) {
        return ChatReplyRequest.Profile.builder()
                .headline(profile.getProfile() != null ? profile.getProfile().getHeadline() : null)
                .skills(collectSkills(profile))
                .yearsOfExperience(totalYears(profile.getExperiences()))
                .build();
    }

    static List<String> collectSkills(CandidateProfileFullResponse full) {
        Stream<String> fromBlock = nullSafe(full.getSkills()).stream().map(CandidateSkillResponse::getSkillName);
        Stream<String> fromProfile = full.getProfile() != null
                ? nullSafe(full.getProfile().getSkills()).stream() : Stream.empty();
        return Stream.concat(fromBlock, fromProfile)
                .filter(s -> s != null && !s.isBlank())
                .map(String::trim)
                .distinct()
                .toList();
    }

    private static Double totalYears(List<ExperienceResponse> experiences) {
        long months = 0;
        for (ExperienceResponse e : nullSafe(experiences)) {
            if (e.getStartDate() == null) continue;
            LocalDate end = (e.isCurrent() || e.getEndDate() == null) ? LocalDate.now() : e.getEndDate();
            months += Math.max(0, ChronoUnit.MONTHS.between(e.getStartDate(), end));
        }
        return months == 0 ? null : Math.round(months / 12.0 * 10) / 10.0;
    }

    private static <T> List<T> nullSafe(List<T> list) {
        return list != null ? list : List.of();
    }
}
