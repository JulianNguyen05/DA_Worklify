package com.worklify.application.auth.service.impl;

import com.worklify.application.auth.dto.*;
import com.worklify.application.common.exception.AuthenticationFailedException;
import com.worklify.application.common.exception.EmailDeliveryException;
import com.worklify.application.common.exception.ForbiddenOperationException;
import com.worklify.application.common.port.EmailSenderPort;
import com.worklify.application.common.port.TokenProviderPort;
import com.worklify.domain.auth.model.*;
import com.worklify.domain.auth.repository.OneTimeCodeRepository;
import com.worklify.domain.auth.repository.UserRepository;
import com.worklify.domain.candidate.repository.CandidateProfileRepository;
import com.worklify.domain.common.valueobject.EmailAddress;
import com.worklify.domain.employer.repository.CompanyProfileRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDateTime;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/** Quên mật khẩu qua email và đăng nhập 2 lớp bằng mã gửi qua email. */
class AuthServiceImplTest {

    private static final String EMAIL = "an@demo.worklify.test";
    private static final String PASSWORD = "Demo@123456";
    private static final PasswordEncoder ENCODER = new BCryptPasswordEncoder(4);

    /** Lưu mã trong bộ nhớ, giống hành vi của OneTimeCodeRepositoryAdapter. */
    static class InMemoryCodes implements OneTimeCodeRepository {
        final List<OneTimeCode> codes = new ArrayList<>();
        private long nextId = 1;

        @Override
        public OneTimeCode save(OneTimeCode code) {
            if (code.getId() == null) {
                ReflectionTestUtils.setField(code, "id", nextId++);
                codes.add(code);
            }
            return code;
        }

        @Override
        public Optional<OneTimeCode> findByTokenHashAndPurpose(String tokenHash, OneTimeCodePurpose purpose) {
            return codes.stream().filter(c -> c.getTokenHash().equals(tokenHash) && c.getPurpose() == purpose).findFirst();
        }

        @Override
        public void invalidateActive(Long userId, OneTimeCodePurpose purpose, LocalDateTime now) {
            codes.stream()
                    .filter(c -> c.getUserId().equals(userId) && c.getPurpose() == purpose && c.getUsedAt() == null)
                    .forEach(c -> c.markUsed(now));
        }
    }

    record Mail(String to, String subject, String body) {}

    private final InMemoryCodes codes = new InMemoryCodes();
    private final List<Mail> outbox = new ArrayList<>();
    private final UserRepository users = mock(UserRepository.class);
    private final TokenProviderPort tokens = mock(TokenProviderPort.class);
    private AuthServiceImpl service;
    private User user;

    @BeforeEach
    void setUp() {
        EmailSenderPort mailer = (to, subject, body) -> outbox.add(new Mail(to, subject, body));
        service = new AuthServiceImpl(users, ENCODER, tokens, mock(CandidateProfileRepository.class),
                mock(CompanyProfileRepository.class), codes, mailer, new LoginAttemptGuard());
        ReflectionTestUtils.setField(service, "frontendBaseUrl", "http://localhost:5173/");
        ReflectionTestUtils.setField(service, "passwordResetMinutes", 30L);
        ReflectionTestUtils.setField(service, "mfaCodeMinutes", 5L);

        user = User.builder().id(7L).email(new EmailAddress(EMAIL)).passwordHash(ENCODER.encode(PASSWORD))
                .role(Role.CANDIDATE).status(UserStatus.ACTIVE).isMfaEnabled(false).build();
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        when(users.findById(7L)).thenReturn(Optional.of(user));
        when(users.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(tokens.generateToken(anyString(), anyString(), anyLong())).thenReturn("jwt-token");
    }

    private static LoginRequest login(String password) {
        LoginRequest r = new LoginRequest();
        r.setEmail(EMAIL);
        r.setPassword(password);
        return r;
    }

    private static MfaVerifyRequest verify(String mfaToken, String code) {
        MfaVerifyRequest r = new MfaVerifyRequest();
        r.setMfaToken(mfaToken);
        r.setCode(code);
        return r;
    }

    private static String extract(String text, String regex) {
        Matcher m = Pattern.compile(regex).matcher(text);
        assertThat(m.find()).as("không thấy %s trong: %s", regex, text).isTrue();
        return m.group(1);
    }

    // ------------------------------------------------------------ đăng nhập + MFA

    @Test
    void dangNhapKhongMfaTraVeTokenNgay() {
        AuthResponse res = service.login(login(PASSWORD));
        assertThat(res.getAccessToken()).isEqualTo("jwt-token");
        assertThat(res.getMfaRequired()).isNull();
        assertThat(res.getMfaEnabled()).isFalse();
        assertThat(outbox).isEmpty();
    }

    @Test
    void expiresInKhopThoiHanThatCuaToken() {
        when(tokens.getExpirationTimeMs()).thenReturn(86_400_000L);
        assertThat(service.login(login(PASSWORD)).getExpiresIn()).isEqualTo(86_400L);
    }

    @Test
    void dangNhapSaiMatKhauBaoLoiChung() {
        assertThatThrownBy(() -> service.login(login("sai")))
                .isInstanceOf(AuthenticationFailedException.class)
                .hasMessage("Email hoặc mật khẩu không chính xác.");
    }

    @Test
    void saiNamLanThiTamKhoaCaMatKhauDung() {
        for (int i = 0; i < 5; i++) {
            assertThatThrownBy(() -> service.login(login("sai"))).isInstanceOf(AuthenticationFailedException.class);
        }
        // Lần thứ 6 bị chặn trước khi kiểm tra mật khẩu, kể cả khi mật khẩu đúng
        assertThatThrownBy(() -> service.login(login(PASSWORD)))
                .isInstanceOf(com.worklify.application.common.exception.TooManyRequestsException.class);
    }

    @Test
    void dangNhapDungThiXoaBoDemSai() {
        for (int i = 0; i < 4; i++) {
            assertThatThrownBy(() -> service.login(login("sai"))).isInstanceOf(AuthenticationFailedException.class);
        }
        service.login(login(PASSWORD));
        for (int i = 0; i < 4; i++) {
            assertThatThrownBy(() -> service.login(login("sai"))).isInstanceOf(AuthenticationFailedException.class);
        }
        assertThat(service.login(login(PASSWORD)).getAccessToken()).isEqualTo("jwt-token");
    }

    @Test
    void batMfaThiDangNhapCanMaGuiQuaEmail() {
        user.enableMfa();
        AuthResponse step1 = service.login(login(PASSWORD));

        assertThat(step1.getAccessToken()).isNull();
        assertThat(step1.getMfaRequired()).isTrue();
        assertThat(step1.getMfaEmailHint()).isEqualTo("a*@demo.worklify.test");
        assertThat(outbox).hasSize(1);
        String code = extract(outbox.get(0).body(), "là: (\\d{6})");
        // Chỉ lưu bản băm, không lưu mã gốc
        assertThat(codes.codes.get(0).getCodeHash()).isNotEqualTo(code).hasSize(64);

        AuthResponse step2 = service.verifyMfa(verify(step1.getMfaToken(), code));
        assertThat(step2.getAccessToken()).isEqualTo("jwt-token");
        assertThat(step2.getMfaEnabled()).isTrue();

        // Mã chỉ dùng được một lần
        assertThatThrownBy(() -> service.verifyMfa(verify(step1.getMfaToken(), code))).hasMessageContaining("hết hạn");
    }

    @Test
    void nhapSaiMaQuaNhieuLanThiMaBiHuy() {
        user.enableMfa();
        AuthResponse step1 = service.login(login(PASSWORD));
        String code = extract(outbox.get(0).body(), "là: (\\d{6})");
        String wrong = code.equals("000000") ? "111111" : "000000";

        assertThatThrownBy(() -> service.verifyMfa(verify(step1.getMfaToken(), wrong))).hasMessageContaining("còn 4 lần");
        for (int i = 0; i < 3; i++) {
            assertThatThrownBy(() -> service.verifyMfa(verify(step1.getMfaToken(), wrong)));
        }
        assertThatThrownBy(() -> service.verifyMfa(verify(step1.getMfaToken(), wrong))).hasMessageContaining("quá nhiều lần");
        // Đã huỷ: kể cả mã đúng cũng không dùng được nữa
        assertThatThrownBy(() -> service.verifyMfa(verify(step1.getMfaToken(), code))).hasMessageContaining("hết hạn");
    }

    @Test
    void dangNhapLaiThiMaCuMatHieuLuc() {
        user.enableMfa();
        AuthResponse first = service.login(login(PASSWORD));
        String firstCode = extract(outbox.get(0).body(), "là: (\\d{6})");
        service.login(login(PASSWORD));
        assertThatThrownBy(() -> service.verifyMfa(verify(first.getMfaToken(), firstCode))).hasMessageContaining("hết hạn");
    }

    @Test
    void taiKhoanBiKhoaKhongNhanMa() {
        user.enableMfa();
        user.ban();
        assertThatThrownBy(() -> service.login(login(PASSWORD))).isInstanceOf(ForbiddenOperationException.class);
        assertThat(outbox).isEmpty();
    }

    @Test
    void tatMfaPhaiDungMatKhau() {
        user.enableMfa();
        ConfirmPasswordRequest wrong = new ConfirmPasswordRequest();
        wrong.setPassword("sai");
        assertThatThrownBy(() -> service.disableMfa(7L, wrong)).hasMessageContaining("không chính xác");
        assertThat(user.isMfaEnabled()).isTrue();

        ConfirmPasswordRequest ok = new ConfirmPasswordRequest();
        ok.setPassword(PASSWORD);
        service.disableMfa(7L, ok);
        assertThat(user.isMfaEnabled()).isFalse();
    }

    @Test
    void batMfaPhaiDungMatKhau() {
        ConfirmPasswordRequest r = new ConfirmPasswordRequest();
        r.setPassword("sai");
        assertThatThrownBy(() -> service.enableMfa(7L, r)).hasMessageContaining("không chính xác");
        assertThat(user.isMfaEnabled()).isFalse();

        r.setPassword(PASSWORD);
        service.enableMfa(7L, r);
        assertThat(user.isMfaEnabled()).isTrue();
    }

    @Test
    void doanMatKhauHienTaiKhiDaDangNhapCungBiChan() {
        ChangePasswordRequest change = new ChangePasswordRequest();
        change.setOldPassword("sai");
        change.setNewPassword("MatKhauMoi123");
        ConfirmPasswordRequest confirm = new ConfirmPasswordRequest();
        confirm.setPassword("sai");
        for (int i = 0; i < 3; i++) {
            assertThatThrownBy(() -> service.changePassword(7L, change)).hasMessageContaining("không chính xác");
        }
        // Đổi chỗ thử sang tắt MFA vẫn tính chung
        for (int i = 0; i < 2; i++) {
            assertThatThrownBy(() -> service.disableMfa(7L, confirm)).hasMessageContaining("không chính xác");
        }
        change.setOldPassword(PASSWORD);
        assertThatThrownBy(() -> service.changePassword(7L, change))
                .isInstanceOf(com.worklify.application.common.exception.TooManyRequestsException.class);
    }

    // ------------------------------------------------------------ quên / đặt lại mật khẩu

    @Test
    void quenMatKhauGuiLinkVaDatLaiDuoc() {
        service.forgotPassword(EMAIL);

        assertThat(outbox).hasSize(1);
        String token = extract(outbox.get(0).body(), "http://localhost:5173/auth/reset-password\\?token=([\\w-]+)");

        ResetPasswordRequest req = new ResetPasswordRequest();
        req.setToken(token);
        req.setNewPassword("MatKhauMoi@1");
        service.resetPassword(req);

        assertThat(ENCODER.matches("MatKhauMoi@1", user.getPasswordHash())).isTrue();
        // Link chỉ dùng một lần
        assertThatThrownBy(() -> service.resetPassword(req)).hasMessageContaining("không hợp lệ hoặc đã hết hạn");
    }

    @Test
    void chiLinkMoiNhatDungDuoc() {
        service.forgotPassword(EMAIL);
        service.forgotPassword(EMAIL);
        String oldToken = extract(outbox.get(0).body(), "token=([\\w-]+)");
        ResetPasswordRequest req = new ResetPasswordRequest();
        req.setToken(oldToken);
        req.setNewPassword("MatKhauMoi@1");
        assertThatThrownBy(() -> service.resetPassword(req)).hasMessageContaining("đã hết hạn");
    }

    @Test
    void linkHetHanKhongDungDuoc() {
        service.forgotPassword(EMAIL);
        String token = extract(outbox.get(0).body(), "token=([\\w-]+)");
        ReflectionTestUtils.setField(codes.codes.get(0), "expiresAt", LocalDateTime.now().minusMinutes(1));
        ResetPasswordRequest req = new ResetPasswordRequest();
        req.setToken(token);
        req.setNewPassword("MatKhauMoi@1");
        assertThatThrownBy(() -> service.resetPassword(req)).hasMessageContaining("đã hết hạn");
    }

    @Test
    void emailChuaDangKyVanBaoThanhCongNhungKhongGuiGi() {
        when(users.findByEmail("la@test.vn")).thenReturn(Optional.empty());
        service.forgotPassword("la@test.vn");
        assertThat(outbox).isEmpty();
        assertThat(codes.codes).isEmpty();
    }

    @Test
    void loiGuiEmailQuenMatKhauKhongLoRaNgoai() {
        EmailSenderPort broken = (to, s, b) -> { throw new EmailDeliveryException("SMTP tắt", null); };
        AuthServiceImpl svc = new AuthServiceImpl(users, ENCODER, tokens, mock(CandidateProfileRepository.class),
                mock(CompanyProfileRepository.class), codes, broken, new LoginAttemptGuard());
        ReflectionTestUtils.setField(svc, "frontendBaseUrl", "http://localhost:5173");
        svc.forgotPassword(EMAIL);   // không ném lỗi -> không lộ email nào có tài khoản
    }

    @Test
    void saiMaMfaTinhLaDangNhapSaiNenKhongXinMaMoiDeDoTiep() {
        user.enableMfa();
        for (int i = 0; i < 5; i++) {
            AuthResponse step1 = service.login(login(PASSWORD));
            String code = extract(outbox.get(i).body(), "là: (\\d{6})");
            String wrong = code.equals("000000") ? "111111" : "000000";
            assertThatThrownBy(() -> service.verifyMfa(verify(step1.getMfaToken(), wrong)));
        }
        assertThatThrownBy(() -> service.login(login(PASSWORD)))
                .isInstanceOf(com.worklify.application.common.exception.TooManyRequestsException.class);
    }

    @Test
    void matKhauDaiHon72ByteBiTuChoi() {
        // BCrypt bỏ phần sau byte thứ 72: nhận mật khẩu dài hơn thì gõ sai đuôi vẫn vào được
        PasswordPolicy.check("a1" + "x".repeat(70), "an@x.test");
        assertThatThrownBy(() -> PasswordPolicy.check("a1" + "x".repeat(71), "an@x.test")).hasMessageContaining("72");
        assertThatThrownBy(() -> PasswordPolicy.check("ậ1".repeat(20), "an@x.test")).hasMessageContaining("chữ có dấu");
    }
}
