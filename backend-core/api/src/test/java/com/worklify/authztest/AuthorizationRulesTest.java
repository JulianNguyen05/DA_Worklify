package com.worklify.authztest;

import com.worklify.api.common.exception.GlobalExceptionHandler;
import com.worklify.api.controller.HealthController;
import com.worklify.api.controller.admin.AdminController;
import com.worklify.api.controller.chat.ChatController;
import com.worklify.api.controller.candidate.CandidateController;
import com.worklify.api.controller.file.FileController;
import com.worklify.api.controller.job.JobController;
import com.worklify.application.job.service.JobService;
import com.worklify.api.controller.subscription.SubscriptionController;
import com.worklify.application.admin.service.AdminReportService;
import com.worklify.application.admin.service.AdminService;
import com.worklify.application.common.port.FileStoragePort;
import com.worklify.application.candidate.service.CandidateService;
import com.worklify.application.chat.service.ChatService;
import com.worklify.application.common.security.AccessControlService;
import com.worklify.application.subscription.PlanGuard;
import com.worklify.application.subscription.service.SubscriptionService;
import com.worklify.domain.candidate.repository.CvDocumentRepository;
import com.worklify.infrastructure.config.SecurityConfig;
import com.worklify.infrastructure.security.JwtAuthenticationFilter;
import com.worklify.infrastructure.security.JwtService;
import com.worklify.infrastructure.security.WorklifyUserDetails;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import java.time.LocalDateTime;
import java.util.Date;
import java.util.List;
import io.jsonwebtoken.MalformedJwtException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AuthenticationProvider;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import javax.sql.DataSource;
import java.sql.Connection;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Kiểm tra luật phân quyền trên chuỗi bảo mật thật (SecurityConfig, JwtAuthenticationFilter, @PreAuthorize,
 * @accessControl), chỉ thay service/repository bằng mock. Token trong test là "Bearer <email>"; vai trò lấy
 * theo tiền tố email (cand.../emp.../admin...).
 */
@WebMvcTest(properties = "worklify.cors.allowed-origins=http://localhost:5173")
@Import({SecurityConfig.class, JwtAuthenticationFilter.class, GlobalExceptionHandler.class,
        AdminController.class, SubscriptionController.class, CandidateController.class,
        FileController.class, HealthController.class, ChatController.class, JobController.class,
        com.worklify.api.controller.notification.NotificationController.class,
        com.worklify.api.controller.calendar.CalendarController.class,
        com.worklify.api.controller.jobalert.JobAlertController.class,
        com.worklify.api.controller.matching.MatchingController.class,
        com.worklify.api.controller.jobapplication.InterviewController.class})
class AuthorizationRulesTest {

    @Autowired MockMvc mvc;

    @MockBean JwtService jwtService;
    @MockBean UserDetailsService userDetailsService;
    @MockBean AuthenticationProvider authenticationProvider;
    @MockBean(name = "accessControl") AccessControlService accessControl;

    @MockBean AdminService adminService;
    @MockBean AdminReportService adminReportService;
    @MockBean SubscriptionService subscriptionService;
    @MockBean CandidateService candidateService;
    @MockBean PlanGuard planGuard;
    @MockBean CvDocumentRepository cvDocumentRepository;
    @MockBean FileStoragePort fileStorage;
    @MockBean DataSource dataSource;
    @MockBean ChatService chatService;
    @MockBean JobService jobService;
    @MockBean com.worklify.application.job.service.JdImportService jdImportService;
    @MockBean com.worklify.application.notification.service.NotificationService notificationService;

    @MockBean com.worklify.application.jobapplication.service.InterviewService interviewService;
    @MockBean com.worklify.application.calendar.service.CalendarService calendarService;
    @MockBean com.worklify.application.jobalert.service.JobAlertService jobAlertService;
    @MockBean com.worklify.application.matching.service.MatchingService matchingService;
    @MockBean com.worklify.application.matching.service.JobListMatchingService jobListMatchingService;
    @MockBean com.worklify.application.candidate.port.CvPreviewPort cvPreviewPort;

    @BeforeEach
    void tokens() throws Exception {
        when(jwtService.extractUsername(anyString())).thenAnswer(inv -> {
            String token = inv.getArgument(0);
            if (token.startsWith("broken")) throw new MalformedJwtException("hỏng");
            return token;
        });
        when(jwtService.isTokenValid(anyString(), anyString())).thenReturn(true);
        when(userDetailsService.loadUserByUsername(anyString())).thenAnswer(inv -> {
            String email = inv.getArgument(0);
            String role = email.startsWith("admin") ? "ADMIN" : email.startsWith("emp") ? "EMPLOYER" : "CANDIDATE";
            return User.withUsername(email).password("x").roles(role).build();
        });
        Connection conn = mock(Connection.class);
        when(conn.isValid(anyInt())).thenReturn(true);
        when(dataSource.getConnection()).thenReturn(conn);
    }

    private static MockHttpServletRequestBuilder as(String email, MockHttpServletRequestBuilder req) {
        return req.header("Authorization", "Bearer " + email);
    }

    @Test
    void publicEndpointsNeedNoToken() throws Exception {
        mvc.perform(get("/api/v1/subscriptions/plans").param("audience", "CANDIDATE")).andExpect(status().isOk());
        mvc.perform(get("/api/v1/health")).andExpect(status().isOk());
    }

    @Test
    void missingOrBrokenTokenOnProtectedEndpointIs401() throws Exception {
        mvc.perform(get("/api/v1/subscriptions/me")).andExpect(status().isUnauthorized());
        mvc.perform(as("broken-token", get("/api/v1/subscriptions/me"))).andExpect(status().isUnauthorized());
    }

    @Test
    void adminAreaOnlyForAdmins() throws Exception {
        mvc.perform(as("cand@x.test", get("/api/v1/admin/users"))).andExpect(status().isForbidden());
        mvc.perform(as("emp@x.test", get("/api/v1/admin/users"))).andExpect(status().isForbidden());
        mvc.perform(as("admin@x.test", get("/api/v1/admin/users"))).andExpect(status().isOk());
        String overview = "/api/v1/admin/reports/overview?from=2026-12-01&to=2026-12-31";
        mvc.perform(as("emp@x.test", get(overview))).andExpect(status().isForbidden());
        mvc.perform(as("admin@x.test", get(overview))).andExpect(status().isOk());
    }

    @Test
    void onlyEmployersCanImportJobDescriptions() throws Exception {
        String path = "/api/v1/jobs/import-jd";
        mvc.perform(multipart(path).param("text", "x")).andExpect(status().isUnauthorized());
        mvc.perform(as("cand@x.test", multipart(path).param("text", "x"))).andExpect(status().isForbidden());
        mvc.perform(as("emp@x.test", multipart(path).param("text", "x"))).andExpect(status().isOk());
    }

    @Test
    void interviewScheduleOnlyByOwnerCompanyAndAnswerOnlyByCandidate() throws Exception {
        String schedule = "{\"scheduledAt\":\"2030-01-07T09:00\",\"durationMinutes\":60,\"mode\":\"PHONE\"}";
        String answer = "{\"action\":\"CONFIRM\",\"revision\":1}";
        String put = "/api/v1/applications/employers/5/9/interview";
        String post = "/api/v1/applications/9/interview/response";
        when(accessControl.ownsCompany(5L, "emp@x.test")).thenReturn(true);
        var json = MediaType.APPLICATION_JSON;
        mvc.perform(put(put).contentType(json).content(schedule))
                .andExpect(status().isUnauthorized());
        mvc.perform(as("emp@x.test", put(put)).contentType(json).content(schedule))
                .andExpect(status().isOk());
        mvc.perform(as("emp2@x.test", put(put)).contentType(json).content(schedule))
                .andExpect(status().isForbidden());
        mvc.perform(as("cand@x.test", put(put)).contentType(json).content(schedule))
                .andExpect(status().isForbidden());
        mvc.perform(as("cand@x.test", post(post)).contentType(json).content(answer)).andExpect(status().isOk());
        mvc.perform(as("emp@x.test", post(post)).contentType(json).content(answer)).andExpect(status().isForbidden());
    }

    @Test
    void adminCannotBuyPlans() throws Exception {
        mvc.perform(as("admin@x.test", post("/api/v1/subscriptions/checkout"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"tier\":\"PRO\",\"months\":1}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void candidateProfileOnlyForItsOwner() throws Exception {
        when(accessControl.isSelf(7L, "cand@x.test")).thenReturn(true);
        when(accessControl.isSelf(8L, "cand@x.test")).thenReturn(false);

        mvc.perform(as("cand@x.test", get("/api/v1/candidates/7/profile"))).andExpect(status().isOk());
        mvc.perform(as("cand@x.test", get("/api/v1/candidates/8/profile"))).andExpect(status().isForbidden());
        // Nhà tuyển dụng không đọc API hồ sơ riêng của ứng viên (dù isSelf có trả gì)
        when(accessControl.isSelf(anyLong(), eq("emp@x.test"))).thenReturn(true);
        mvc.perform(as("emp@x.test", get("/api/v1/candidates/7/profile"))).andExpect(status().isForbidden());
    }

    @Test
    void fullCandidateProfileNeedsApplicationOrSearchPlan() throws Exception {
        when(accessControl.canViewCandidateProfile(7L, "emp@x.test")).thenReturn(false);
        mvc.perform(as("emp@x.test", get("/api/v1/candidates/7/profile/full"))).andExpect(status().isForbidden());
        when(accessControl.canViewCandidateProfile(7L, "emp@x.test")).thenReturn(true);
        mvc.perform(as("emp@x.test", get("/api/v1/candidates/7/profile/full"))).andExpect(status().isOk());
        // Ứng viên khác không đọc được, admin thì được
        when(accessControl.isSelf(7L, "cand@x.test")).thenReturn(false);
        mvc.perform(as("cand@x.test", get("/api/v1/candidates/7/profile/full"))).andExpect(status().isForbidden());
        mvc.perform(as("admin@x.test", get("/api/v1/candidates/7/profile/full"))).andExpect(status().isOk());
    }

    @Test
    void skillMapOnlyForLoggedInCandidate() throws Exception {
        mvc.perform(get("/api/v1/matching/me/skill-map")).andExpect(status().isUnauthorized());
        mvc.perform(as("emp@x.test", get("/api/v1/matching/me/skill-map"))).andExpect(status().isForbidden());
        mvc.perform(as("admin@x.test", get("/api/v1/matching/me/skill-map"))).andExpect(status().isForbidden());
        verifyNoInteractions(matchingService);

        mvc.perform(as("cand@x.test", get("/api/v1/matching/me/skill-map"))).andExpect(status().isOk());
        verify(matchingService).getSkillMap("cand@x.test");
    }

    @Test
    void jobScoresOnlyForLoggedInCandidate() throws Exception {
        for (String url : new String[]{"/api/v1/matching/me/job-scores?keyword=java", "/api/v1/matching/me/ranked-jobs?keyword=java"}) {
            mvc.perform(get(url)).andExpect(status().isUnauthorized());
            mvc.perform(as("emp@x.test", get(url))).andExpect(status().isForbidden());
        }
        verifyNoInteractions(jobListMatchingService);
        mvc.perform(as("cand@x.test", get("/api/v1/matching/me/ranked-jobs?keyword=java&page=-1&size=999"))).andExpect(status().isOk());
        verify(jobListMatchingService).searchByScore("cand@x.test",
                new com.worklify.domain.job.model.JobSearchFilter("java", null, null, null, null), 0, 50);
    }

    @Test
    void reopenJobOnlyForEmployerOwningTheCompany() throws Exception {
        String body = "{\"expiresAt\":\"2027-03-01T23:59:00\"}";
        when(accessControl.ownsCompany(10L, "emp@x.test")).thenReturn(true);
        when(accessControl.ownsCompany(11L, "emp@x.test")).thenReturn(false);
        when(jobService.reopenJob(eq(10L), eq(5L), any())).thenReturn(
                com.worklify.application.job.dto.JobPostingResponse.builder().id(5L)
                        .status(com.worklify.domain.job.model.JobStatus.ACTIVE).build());

        mvc.perform(as("emp@x.test", patch("/api/v1/jobs/employers/10/5/reopen"))
                .contentType("application/json").content(body)).andExpect(status().isOk());
        // Công ty của người khác
        mvc.perform(as("emp@x.test", patch("/api/v1/jobs/employers/11/5/reopen"))
                .contentType("application/json").content(body)).andExpect(status().isForbidden());
        // Ứng viên (dù isSelf/ownsCompany có trả gì) và khách
        when(accessControl.ownsCompany(anyLong(), eq("cand@x.test"))).thenReturn(true);
        mvc.perform(as("cand@x.test", patch("/api/v1/jobs/employers/10/5/reopen"))
                .contentType("application/json").content(body)).andExpect(status().isForbidden());
        mvc.perform(patch("/api/v1/jobs/employers/10/5/reopen")
                .contentType("application/json").content(body)).andExpect(status().isUnauthorized());
        // Thiếu hạn nộp → 400
        mvc.perform(as("emp@x.test", patch("/api/v1/jobs/employers/10/5/reopen"))
                .contentType("application/json").content("{}")).andExpect(status().isBadRequest());
    }

    @Test
    void cvFileNeedsCanViewCvOrAdmin() throws Exception {
        when(accessControl.canViewCv(5L, "emp@x.test")).thenReturn(false);
        mvc.perform(as("emp@x.test", get("/api/v1/files/cv/5"))).andExpect(status().isForbidden());
        mvc.perform(as("emp@x.test", get("/api/v1/files/cv/5/pages/1"))).andExpect(status().isForbidden());
        mvc.perform(as("emp@x.test", get("/api/v1/files/cv/5/thumbnail"))).andExpect(status().isForbidden());
        // Admin qua được bước phân quyền (CV không tồn tại trong mock → 404, không phải 403)
        mvc.perform(as("admin@x.test", get("/api/v1/files/cv/5"))).andExpect(status().isNotFound());
    }

    @Test
    void tokenIssuedBeforePasswordChangeIsRejected() throws Exception {
        // Đổi mật khẩu 1 phút trước; token cũ cấp 1 giờ trước, token mới cấp ngay bây giờ
        when(userDetailsService.loadUserByUsername("cand@x.test")).thenReturn(new WorklifyUserDetails(
                "cand@x.test", "x", true, List.of(new SimpleGrantedAuthority("ROLE_CANDIDATE")),
                LocalDateTime.now().minusMinutes(1)));
        when(subscriptionService.getPlans(anyString())).thenReturn(List.of());

        when(jwtService.extractIssuedAt(anyString())).thenReturn(new Date(System.currentTimeMillis() - 3_600_000));
        mvc.perform(as("cand@x.test", get("/api/v1/subscriptions/me"))).andExpect(status().isUnauthorized());

        when(jwtService.extractIssuedAt(anyString())).thenReturn(new Date());
        mvc.perform(as("cand@x.test", get("/api/v1/subscriptions/me"))).andExpect(status().isOk());
    }

    @Test
    void chatbotOnlyForLoggedInCandidatesAndEmployers() throws Exception {
        String body = "{\"message\":\"Tìm việc Java\"}";
        mvc.perform(post("/api/v1/chat/messages").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/chat/conversations")).andExpect(status().isUnauthorized());
        mvc.perform(as("admin@x.test", post("/api/v1/chat/messages"))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isForbidden());
        mvc.perform(as("admin@x.test", get("/api/v1/chat/conversations"))).andExpect(status().isForbidden());
        verifyNoInteractions(chatService);

        mvc.perform(as("cand@x.test", post("/api/v1/chat/messages"))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk());
        verify(chatService).chat(eq("cand@x.test"), any(), any());
        mvc.perform(as("emp@x.test", get("/api/v1/chat/conversations"))).andExpect(status().isOk());
        verify(chatService).listConversations("emp@x.test", 0, 20);
    }

    @Test
    void notificationsAlwaysBelongToLoggedInUser() throws Exception {
        mvc.perform(get("/api/v1/notifications")).andExpect(status().isUnauthorized());
        mvc.perform(patch("/api/v1/notifications/5/read")).andExpect(status().isUnauthorized());
        verifyNoInteractions(notificationService);

        when(accessControl.requireUserId("cand@x.test")).thenReturn(7L);
        mvc.perform(as("cand@x.test", patch("/api/v1/notifications/5/read"))).andExpect(status().isOk());
        verify(notificationService).markRead(7L, 5L);
    }

    @Test
    void calendarAlwaysBelongsToLoggedInUser() throws Exception {
        String url = "/api/v1/calendar?from=2030-01-01&to=2030-01-31";
        mvc.perform(get(url)).andExpect(status().isUnauthorized());
        mvc.perform(as("admin@x.test", get(url))).andExpect(status().isForbidden());
        // Thiếu ngày hoặc ngày sai định dạng → 400
        mvc.perform(as("cand@x.test", get("/api/v1/calendar?from=2030-01-01"))).andExpect(status().isBadRequest());
        mvc.perform(as("cand@x.test", get("/api/v1/calendar?from=x&to=2030-01-31"))).andExpect(status().isBadRequest());
        verifyNoInteractions(calendarService);

        var from = java.time.LocalDate.of(2030, 1, 1);
        var to = java.time.LocalDate.of(2030, 1, 31);
        when(accessControl.requireUserId("cand@x.test")).thenReturn(7L);
        when(accessControl.requireUserId("emp@x.test")).thenReturn(8L);
        // userId do client tự thêm vào bị bỏ qua
        mvc.perform(as("cand@x.test", get(url + "&userId=99"))).andExpect(status().isOk());
        verify(calendarService).getEvents(7L, from, to);
        mvc.perform(as("emp@x.test", get(url))).andExpect(status().isOk());
        verify(calendarService).getEvents(8L, from, to);
        verifyNoMoreInteractions(calendarService);
    }

    @Test
    void jobAlertsAlwaysBelongToLoggedInCandidate() throws Exception {
        String url = "/api/v1/job-alerts/settings";
        String body = "{\"enabled\":true,\"emailEnabled\":false,\"minScore\":60}";
        mvc.perform(get("/api/v1/job-alerts")).andExpect(status().isUnauthorized());
        mvc.perform(as("emp@x.test", get("/api/v1/job-alerts"))).andExpect(status().isForbidden());
        mvc.perform(as("emp@x.test", put(url)).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isForbidden());
        // Thiếu trường hoặc mức điểm ngoài khoảng → 400
        mvc.perform(as("cand@x.test", put(url)).contentType(MediaType.APPLICATION_JSON).content("{\"enabled\":true}"))
                .andExpect(status().isBadRequest());
        mvc.perform(as("cand@x.test", put(url)).contentType(MediaType.APPLICATION_JSON).content(body.replace("60", "10")))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(jobAlertService);

        when(accessControl.requireUserId("cand@x.test")).thenReturn(7L);
        mvc.perform(as("cand@x.test", put(url + "?userId=99")).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk());
        verify(jobAlertService).updateSettings(7L,
                new com.worklify.application.jobalert.dto.JobAlertSettingsDto(true, false, 60));
    }

    @Test
    void chatbotRejectsBlankMessageBeforeCallingService() throws Exception {
        mvc.perform(as("cand@x.test", post("/api/v1/chat/messages"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"message\":\"  \"}"))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(chatService);
    }
}
