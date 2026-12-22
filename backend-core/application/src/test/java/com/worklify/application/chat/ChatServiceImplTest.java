package com.worklify.application.chat;

import com.worklify.application.candidate.dto.CandidateProfileFullResponse;
import com.worklify.application.candidate.dto.CandidateSkillResponse;
import com.worklify.application.candidate.service.CandidateService;
import com.worklify.application.chat.dto.ChatAnalysis;
import com.worklify.application.chat.dto.ChatJobCard;
import com.worklify.application.chat.dto.ChatMessageRequest;
import com.worklify.application.chat.dto.ChatMessageResponse;
import com.worklify.application.chat.dto.ChatReplyRequest;
import com.worklify.application.chat.port.ChatAgentPort;
import com.worklify.application.chat.service.ChatStreamListener;
import com.worklify.application.chat.service.impl.ChatServiceImpl;
import com.worklify.application.common.dto.PageResponse;
import com.worklify.application.common.exception.AiServiceException;
import com.worklify.application.common.exception.ForbiddenOperationException;
import com.worklify.application.common.exception.PlanUpgradeRequiredException;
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
import com.worklify.domain.employer.repository.CompanyProfileRepository;
import com.worklify.domain.job.model.JobPosting;
import com.worklify.domain.job.model.JobSearchFilter;
import com.worklify.domain.job.model.JobStatus;
import com.worklify.domain.job.repository.JobPostingRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.function.Consumer;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class ChatServiceImplTest {

    private static final String EMAIL = "cand@x.test";

    private final UserRepository users = mock(UserRepository.class);
    private final ChatConversationRepository conversations = mock(ChatConversationRepository.class);
    private final ChatMessageRepository messages = mock(ChatMessageRepository.class);
    private final JobPostingRepository jobPostings = mock(JobPostingRepository.class);
    private final CompanyProfileRepository companies = mock(CompanyProfileRepository.class);
    private final JobService jobService = mock(JobService.class);
    private final CandidateService candidateService = mock(CandidateService.class);
    private final PlanGuard planGuard = mock(PlanGuard.class);
    private final ChatAgentPort agent = mock(ChatAgentPort.class);

    private ChatServiceImpl service;
    private RecordingListener listener;

    @BeforeEach
    void setUp() {
        service = new ChatServiceImpl(users, conversations, messages, jobPostings, companies, jobService,
                candidateService, planGuard, agent, 2);
        listener = new RecordingListener();
        stubUser(EMAIL, 7L, Role.CANDIDATE);
        when(conversations.save(any())).thenAnswer(inv -> withId(inv.getArgument(0), 100L));
        when(messages.saveAll(any())).thenAnswer(inv -> {
            List<ChatMessage> in = inv.getArgument(0);
            List<ChatMessage> out = new ArrayList<>();
            for (int i = 0; i < in.size(); i++) out.add(copyWithId(in.get(i), 500L + i));
            return out;
        });
        when(agent.analyze(anyString(), anyString())).thenReturn(ChatAnalysis.guide());
        replyWith("Xin ", "chào");
    }

    // ------------------------------------------------------------- lượt chat thành công

    @Test
    void guideQuestionStreamsAnswerAndSavesBothMessages() {
        service.chat(EMAIL, new ChatMessageRequest(null, "  Làm sao tạo CV?  "), listener);

        assertThat(listener.events).containsExactly("start:100:Làm sao tạo CV?:0", "delta:Xin ", "delta:chào", "done:501");
        verify(planGuard).reserveMonthlyUse(7L, PlanFeature.CHATBOT_PER_MONTH);
        verify(planGuard, never()).releaseMonthlyUse(anyLong(), any(), any());
        verifyNoInteractions(jobService);

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<ChatMessage>> saved = ArgumentCaptor.forClass(List.class);
        verify(messages).saveAll(saved.capture());
        assertThat(saved.getValue()).extracting(ChatMessage::getSender, ChatMessage::getContent)
                .containsExactly(org.assertj.core.groups.Tuple.tuple(ChatSender.USER, "Làm sao tạo CV?"),
                        org.assertj.core.groups.Tuple.tuple(ChatSender.ASSISTANT, "Xin chào"));
        assertThat(saved.getValue().get(1).getCreatedAt()).isAfter(saved.getValue().get(0).getCreatedAt());

        ChatReplyRequest sent = capturedReply();
        assertThat(sent.getRole()).isEqualTo("CANDIDATE");
        assertThat(sent.isJobSearchPerformed()).isFalse();
        assertThat(sent.getHistory()).isEmpty();
    }

    @Test
    void industryFromAnalysisFiltersJobs() {
        when(agent.analyze(anyString(), anyString())).thenReturn(ChatAnalysis.builder()
                .intent(ChatAnalysis.JOB_SEARCH).keywords(List.of()).industry("Tài chính - Ngân hàng").build());
        when(jobService.searchJobs(any(), any())).thenReturn(page(job(1L, "Chuyên viên tín dụng")));

        service.chat(EMAIL, new ChatMessageRequest(null, "có việc ngành ngân hàng không"), listener);

        ArgumentCaptor<JobSearchFilter> filters = ArgumentCaptor.forClass(JobSearchFilter.class);
        verify(jobService).searchJobs(filters.capture(), any());
        assertThat(filters.getValue().industry()).isEqualTo("Tài chính - Ngân hàng");
        assertThat(filters.getValue().keyword()).isNull();
        assertThat(listener.jobs).extracting(ChatJobCard::getId).containsExactly(1L);
    }

    @Test
    void unknownIndustryFromMlIsIgnoredInsteadOfFailingTheTurn() {
        when(agent.analyze(anyString(), anyString())).thenReturn(ChatAnalysis.builder()
                .intent(ChatAnalysis.JOB_SEARCH).keywords(List.of("Java")).industry("Ngành lạ").build());
        when(jobService.searchJobs(any(), any())).thenReturn(page(job(1L, "Java Dev")));

        service.chat(EMAIL, new ChatMessageRequest(null, "việc Java"), listener);

        ArgumentCaptor<JobSearchFilter> filters = ArgumentCaptor.forClass(JobSearchFilter.class);
        verify(jobService).searchJobs(filters.capture(), any());
        assertThat(filters.getValue().industry()).isNull();
        assertThat(listener.jobs).extracting(ChatJobCard::getId).containsExactly(1L);
    }

    @Test
    void jobSearchUsesRealJobsMergedAcrossKeywords() {
        when(agent.analyze(anyString(), anyString())).thenReturn(ChatAnalysis.builder()
                .intent(ChatAnalysis.JOB_SEARCH).keywords(List.of("Java", "Spring Boot"))
                .location("Hà Nội").salaryMin(30).salaryMax(20).build());
        when(jobService.searchJobs(any(), any())).thenAnswer(inv -> {
            JobSearchFilter f = inv.getArgument(0);
            return "Java".equals(f.keyword()) ? page(job(1L, "Java Dev"), job(2L, "Java Lead"))
                    : page(job(2L, "Java Lead"), job(3L, "Spring Boot Dev"));
        });

        service.chat(EMAIL, new ChatMessageRequest(null, "việc Java Spring Boot ở Hà Nội 20-30 triệu"), listener);

        ArgumentCaptor<JobSearchFilter> filters = ArgumentCaptor.forClass(JobSearchFilter.class);
        verify(jobService, times(2)).searchJobs(filters.capture(), any());
        assertThat(filters.getAllValues()).allSatisfy(f -> {
            assertThat(f.location()).isEqualTo("Hà Nội");
            assertThat(f.salaryMin()).isEqualTo(20); // lương bị đảo được sắp lại
            assertThat(f.salaryMax()).isEqualTo(30);
        });
        assertThat(listener.jobs).extracting(ChatJobCard::getId).containsExactly(1L, 2L, 3L);

        ChatReplyRequest sent = capturedReply();
        assertThat(sent.isJobSearchPerformed()).isTrue();
        assertThat(sent.getJobs()).extracting(ChatReplyRequest.Job::getTitle).containsExactly("Java Dev", "Java Lead", "Spring Boot Dev");
        assertThat(sent.getSearchSummary()).isEqualTo("Java / Spring Boot, Hà Nội, lương 20-30 triệu");

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<ChatMessage>> saved = ArgumentCaptor.forClass(List.class);
        verify(messages).saveAll(saved.capture());
        assertThat(saved.getValue().get(1).getJobIds()).containsExactly(1L, 2L, 3L);
    }

    @Test
    void rankingPrefersTitleMatchesAndDropsWeakOnes() {
        when(agent.analyze(anyString(), anyString())).thenReturn(ChatAnalysis.builder()
                .intent(ChatAnalysis.JOB_SEARCH).keywords(List.of("Backend", "Java")).build());
        JobPostingResponse frontend = JobPostingResponse.builder().id(1L).title("Frontend Developer (ReactJS)")
                .description("Phối hợp với đội backend viết bằng Java").build();
        JobPostingResponse backend = JobPostingResponse.builder().id(2L).title("Backend Developer (Java Spring Boot)").build();
        JobPostingResponse senior = JobPostingResponse.builder().id(3L).title("Senior JAVA Developer")
                .requirements("Kinh nghiệm BACKEND").build();
        when(jobService.searchJobs(any(), any())).thenAnswer(inv -> {
            JobSearchFilter f = inv.getArgument(0);
            return "Backend".equals(f.keyword()) ? page(frontend, backend, senior) : page(senior, backend);
        });

        service.chat(EMAIL, new ChatMessageRequest(null, "việc backend java"), listener);

        assertThat(listener.jobs).extracting(ChatJobCard::getId).containsExactly(2L, 3L);
    }

    @Test
    void profileMatchSearchesBySkillsOfTheCandidate() {
        when(agent.analyze(anyString(), anyString())).thenReturn(ChatAnalysis.builder()
                .intent(ChatAnalysis.PROFILE_MATCH).keywords(List.of()).build());
        CandidateProfileFullResponse profile = CandidateProfileFullResponse.builder()
                .skills(List.of(skill("Java"), skill("MySQL"), skill("Docker"), skill("Git"))).build();
        when(candidateService.getFullProfile(7L)).thenReturn(profile);
        when(jobService.searchJobs(any(), any())).thenReturn(page());

        service.chat(EMAIL, new ChatMessageRequest(null, "việc nào hợp với tôi"), listener);

        ArgumentCaptor<JobSearchFilter> filters = ArgumentCaptor.forClass(JobSearchFilter.class);
        verify(jobService, times(3)).searchJobs(filters.capture(), any());
        assertThat(filters.getAllValues()).extracting(JobSearchFilter::keyword).containsExactly("Java", "MySQL", "Docker");
        assertThat(capturedReply().getProfile().getSkills()).contains("Git");
    }

    @Test
    void continuingConversationSendsRecentHistory() {
        stubConversation(55L, 7L);
        when(messages.findRecent(55L, 6)).thenReturn(List.of(
                ChatMessage.fromUser(55L, "câu trước"), ChatMessage.fromAssistant(55L, "trả lời trước", List.of())));

        service.chat(EMAIL, new ChatMessageRequest(55L, "tiếp theo?"), listener);

        assertThat(capturedReply().getHistory()).extracting(ChatReplyRequest.Turn::getRole)
                .containsExactly("USER", "ASSISTANT");
        verify(conversations, never()).deleteWithMessages(anyLong());
        assertThat(listener.events.get(0)).startsWith("start:55:");
    }

    @Test
    void employerUsesEmployerQuota() {
        stubUser("emp@x.test", 9L, Role.EMPLOYER);
        service.chat("emp@x.test", new ChatMessageRequest(null, "đăng tin thế nào"), listener);
        verify(planGuard).reserveMonthlyUse(9L, PlanFeature.EMPLOYER_CHATBOT_PER_MONTH);
    }

    @Test
    void analyzeFailureFallsBackToGuide() {
        when(agent.analyze(anyString(), anyString())).thenThrow(new AiServiceException("ml down"));
        service.chat(EMAIL, new ChatMessageRequest(null, "xin chào"), listener);
        assertThat(capturedReply().getIntent()).isEqualTo(ChatAnalysis.GUIDE);
        assertThat(listener.events).last().isEqualTo("done:501");
    }

    // ------------------------------------------------------------- bị chặn trước khi bắt đầu

    @Test
    void adminIsRejected() {
        stubUser("admin@x.test", 1L, Role.ADMIN);
        assertThatThrownBy(() -> service.chat("admin@x.test", new ChatMessageRequest(null, "hi"), listener))
                .isInstanceOf(ForbiddenOperationException.class);
        verifyNoInteractions(planGuard, agent);
    }

    @Test
    void otherUsersConversationLooksNotFound() {
        stubConversation(55L, 999L);
        assertThatThrownBy(() -> service.chat(EMAIL, new ChatMessageRequest(55L, "hi"), listener))
                .isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> service.getMessages(EMAIL, 55L)).isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> service.deleteConversation(EMAIL, 55L)).isInstanceOf(ResourceNotFoundException.class);
        verify(conversations, never()).deleteWithMessages(anyLong());
        verifyNoInteractions(planGuard);
    }

    @Test
    void tooLongMessageIsRejectedBeforeQuota() {
        assertThatThrownBy(() -> service.chat(EMAIL, new ChatMessageRequest(null, "a".repeat(1001)), listener))
                .isInstanceOf(IllegalArgumentException.class);
        verifyNoInteractions(planGuard);
    }

    @Test
    void quotaExhaustedPropagates402AndFreesSlot() {
        doThrow(new PlanUpgradeRequiredException("hết lượt", "CHATBOT_PER_MONTH", "PRO"))
                .when(planGuard).reserveMonthlyUse(7L, PlanFeature.CHATBOT_PER_MONTH);
        for (int i = 0; i < 3; i++) { // 3 lần > 2 slot: slot phải được trả lại sau mỗi lần lỗi
            assertThatThrownBy(() -> service.chat(EMAIL, new ChatMessageRequest(null, "hi"), listener))
                    .isInstanceOf(PlanUpgradeRequiredException.class);
        }
        verify(planGuard, never()).releaseMonthlyUse(anyLong(), any(), any());
        verifyNoInteractions(agent);
        assertThat(listener.events).isEmpty();
    }

    @Test
    void busyWhenAllSlotsTaken() throws Exception {
        ChatServiceImpl single = new ChatServiceImpl(users, conversations, messages, jobPostings, companies,
                jobService, candidateService, planGuard, agent, 1);
        CountDownLatch streaming = new CountDownLatch(1);
        CountDownLatch release = new CountDownLatch(1);
        doAnswer(inv -> {
            streaming.countDown();
            release.await(5, TimeUnit.SECONDS);
            Consumer<String> onDelta = inv.getArgument(1);
            onDelta.accept("ok");
            return null;
        }).when(agent).streamReply(any(), any());

        Thread first = new Thread(() -> single.chat(EMAIL, new ChatMessageRequest(null, "một"), new RecordingListener()));
        first.start();
        assertThat(streaming.await(5, TimeUnit.SECONDS)).isTrue();
        assertThatThrownBy(() -> single.chat(EMAIL, new ChatMessageRequest(null, "hai"), listener))
                .isInstanceOf(AiServiceException.class).hasMessageContaining("bận");
        release.countDown();
        first.join(5000);
        verify(planGuard, times(1)).reserveMonthlyUse(anyLong(), any());
    }

    // ------------------------------------------------------------- lỗi sau khi đã bắt đầu

    @Test
    void llmDownAfterStartReportsErrorRefundsQuotaAndDropsEmptyConversation() {
        doThrow(new AiServiceException("Trợ lý AI (LLM) đang không hoạt động"))
                .when(agent).streamReply(any(), any());

        service.chat(EMAIL, new ChatMessageRequest(null, "hi"), listener);

        assertThat(listener.events).containsExactly("start:100:hi:0", "error:Trợ lý AI (LLM) đang không hoạt động");
        verify(planGuard).releaseMonthlyUse(eq(7L), eq(PlanFeature.CHATBOT_PER_MONTH), any());
        verify(conversations).deleteWithMessages(100L);
        verify(messages, never()).saveAll(any());
    }

    @Test
    void failureMidAnswerKeepsQuotaButSavesNothing() {
        doAnswer(inv -> {
            Consumer<String> onDelta = inv.getArgument(1);
            onDelta.accept("Một phần");
            throw new AiServiceException("đứt");
        }).when(agent).streamReply(any(), any());

        service.chat(EMAIL, new ChatMessageRequest(null, "hi"), listener);

        assertThat(listener.events).last().isEqualTo("error:đứt");
        verify(planGuard, never()).releaseMonthlyUse(anyLong(), any(), any());
        verify(messages, never()).saveAll(any());
    }

    @Test
    void clientDisconnectAfterSaveKeepsHistory() {
        listener.failOnDone = true;
        service.chat(EMAIL, new ChatMessageRequest(null, "hi"), listener);
        verify(messages).saveAll(any());
        verify(conversations, never()).deleteWithMessages(anyLong());
        verify(planGuard, never()).releaseMonthlyUse(anyLong(), any(), any());
    }

    // ------------------------------------------------------------- lịch sử

    @Test
    void historyRebuildsJobCardsInBatch() {
        stubConversation(55L, 7L);
        when(messages.findByConversationId(55L)).thenReturn(List.of(
                ChatMessage.fromUser(55L, "việc java"),
                ChatMessage.fromAssistant(55L, "Có 2 tin", List.of(1L, 404L))));
        JobPosting closed = JobPosting.builder().id(1L).companyId(3L).title("Java Dev")
                .status(JobStatus.CLOSED).expiresAt(LocalDateTime.now().plusDays(3)).build();
        when(jobPostings.findAllByIds(any())).thenReturn(Map.of(1L, closed));
        when(companies.findAllByIds(any())).thenReturn(Map.of());

        List<ChatMessageResponse> result = service.getMessages(EMAIL, 55L);

        assertThat(result).hasSize(2);
        assertThat(result.get(1).getJobs()).singleElement().satisfies(card -> {
            assertThat(card.getTitle()).isEqualTo("Java Dev");
            assertThat(card.isOpenForApplications()).isFalse();
        });
        verify(jobPostings, times(1)).findAllByIds(any());
    }

    @Test
    void listConversationsCapsPageSize() {
        when(conversations.findByUserId(eq(7L), any())).thenReturn(
                new com.worklify.domain.common.DomainPage<>(List.of(), 0, 0, 0, 50));
        PageResponse<?> page = service.listConversations(EMAIL, -1, 500);
        assertThat(page.getContent()).isEmpty();
        verify(conversations).findByUserId(eq(7L), argThat(p -> p.getPageSize() == 50 && p.getPageNumber() == 0));
    }

    // ------------------------------------------------------------- helpers

    private void stubUser(String email, Long id, Role role) {
        User user = mock(User.class);
        when(user.getId()).thenReturn(id);
        when(user.getRole()).thenReturn(role);
        when(users.findByEmail(email)).thenReturn(Optional.of(user));
    }

    private void stubConversation(Long id, Long ownerId) {
        when(conversations.findById(id)).thenReturn(Optional.of(withId(ChatConversation.start(ownerId, "cũ"), id)));
    }

    private void replyWith(String... chunks) {
        doAnswer(inv -> {
            Consumer<String> onDelta = inv.getArgument(1);
            for (String c : chunks) onDelta.accept(c);
            return null;
        }).when(agent).streamReply(any(), any());
    }

    private ChatReplyRequest capturedReply() {
        ArgumentCaptor<ChatReplyRequest> captor = ArgumentCaptor.forClass(ChatReplyRequest.class);
        verify(agent).streamReply(captor.capture(), any());
        return captor.getValue();
    }

    private static ChatConversation withId(ChatConversation c, Long id) {
        return ChatConversation.builder().id(c.getId() != null ? c.getId() : id).userId(c.getUserId())
                .title(c.getTitle()).createdAt(c.getCreatedAt()).updatedAt(c.getUpdatedAt()).build();
    }

    private static ChatMessage copyWithId(ChatMessage m, Long id) {
        return ChatMessage.builder().id(id).conversationId(m.getConversationId()).sender(m.getSender())
                .content(m.getContent()).jobIds(m.getJobIds()).createdAt(m.getCreatedAt()).build();
    }

    private static JobPostingResponse job(Long id, String title) {
        return JobPostingResponse.builder().id(id).title(title).companyName("ACME").build();
    }

    private static PageResponse<JobPostingResponse> page(JobPostingResponse... jobs) {
        return PageResponse.<JobPostingResponse>builder().content(List.of(jobs)).build();
    }

    private static CandidateSkillResponse skill(String name) {
        return CandidateSkillResponse.builder().skillName(name).build();
    }

    private static class RecordingListener implements ChatStreamListener {
        final List<String> events = new ArrayList<>();
        List<ChatJobCard> jobs = List.of();
        boolean failOnDone;

        @Override
        public void onStart(Long conversationId, String title, List<ChatJobCard> jobs) {
            this.jobs = jobs;
            events.add("start:" + conversationId + ":" + title + ":" + jobs.size());
        }

        @Override
        public void onDelta(String text) {
            events.add("delta:" + text);
        }

        @Override
        public void onDone(Long messageId) {
            if (failOnDone) throw new java.io.UncheckedIOException(new java.io.IOException("đã đóng"));
            events.add("done:" + messageId);
        }

        @Override
        public void onError(String message) {
            events.add("error:" + message);
        }
    }
}
