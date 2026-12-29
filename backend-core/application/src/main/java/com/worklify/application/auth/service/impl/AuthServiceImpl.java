package com.worklify.application.auth.service.impl;

import com.worklify.application.common.exception.AuthenticationFailedException;
import com.worklify.application.common.exception.ResourceNotFoundException;
import com.worklify.application.auth.dto.*;
import com.worklify.application.auth.service.AuthService;
import com.worklify.application.common.exception.EmailDeliveryException;
import com.worklify.application.common.exception.ForbiddenOperationException;
import com.worklify.application.common.port.EmailSenderPort;
import com.worklify.application.common.port.TokenProviderPort;
import com.worklify.domain.auth.model.OneTimeCode;
import com.worklify.domain.auth.model.OneTimeCodePurpose;
import com.worklify.domain.auth.model.Role;
import com.worklify.domain.auth.model.User;
import com.worklify.domain.auth.model.UserStatus;
import com.worklify.domain.auth.repository.OneTimeCodeRepository;
import com.worklify.domain.auth.repository.UserRepository;
import com.worklify.domain.candidate.model.CandidateProfile;
import com.worklify.domain.candidate.repository.CandidateProfileRepository;
import com.worklify.domain.common.valueobject.EmailAddress;
import com.worklify.domain.employer.model.CompanyProfile;
import com.worklify.domain.employer.repository.CompanyProfileRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Optional;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthServiceImpl implements AuthService {

    private static final String INVALID_LOGIN = "Email hoặc mật khẩu không chính xác.";
    private static final String MFA_SESSION_EXPIRED = "Mã xác thực đã hết hạn hoặc không còn hiệu lực, vui lòng đăng nhập lại.";

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final TokenProviderPort tokenProviderPort;
    private final CandidateProfileRepository candidateProfileRepository;
    private final CompanyProfileRepository companyProfileRepository;
    private final OneTimeCodeRepository oneTimeCodeRepository;
    private final EmailSenderPort emailSenderPort;
    private final LoginAttemptGuard loginAttemptGuard;

    /** Trang frontend nhận link đặt lại mật khẩu: {base}/auth/reset-password?token=... */
    @Value("${worklify.frontend.base-url:http://localhost:5173}")
    private String frontendBaseUrl;

    @Value("${worklify.auth.password-reset-minutes:30}")
    private long passwordResetMinutes;

    @Value("${worklify.auth.mfa-code-minutes:5}")
    private long mfaCodeMinutes;

    // =====================================================================
    // Đăng ký
    // =====================================================================

    @Override
    @Transactional
    public UserResponse register(RegisterRequest request) {
        validateRoleSpecificInvariants(request);

        EmailAddress emailAddress = new EmailAddress(request.getEmail());

        if (userRepository.existsByEmail(emailAddress.value())) {
            throw new IllegalArgumentException("Địa chỉ email này đã tồn tại trên hệ thống.");
        }

        PasswordPolicy.check(request.getPassword(), emailAddress.value());
        String hashedPassword = passwordEncoder.encode(request.getPassword());

        User newUser = User.builder()
                .email(emailAddress)
                .passwordHash(hashedPassword)
                .role(request.getRole())
                .status(UserStatus.ACTIVE)
                .isMfaEnabled(false)
                .build();

        User savedUser = userRepository.save(newUser);

        // Tự động khởi tạo Profile sau khi đăng ký thành công
        if (savedUser.getRole() == Role.CANDIDATE && request.getFullName() != null) {
            CandidateProfile profile = CandidateProfile.create(savedUser.getId(), request.getFullName());
            candidateProfileRepository.save(profile);
        } else if (savedUser.getRole() == Role.EMPLOYER && request.getCompanyName() != null) {
            CompanyProfile profile = CompanyProfile.createInitial(
                    savedUser.getId(), request.getCompanyName(), null, null
            );
            companyProfileRepository.save(profile);
        }

        return UserResponse.builder()
                .id(savedUser.getId())
                .email(savedUser.getEmail().value())
                .role(savedUser.getRole())
                .status(savedUser.getStatus())
                .mfaEnabled(savedUser.isMfaEnabled())
                .build();
    }

    private void validateRoleSpecificInvariants(RegisterRequest request) {
        // Tài khoản ADMIN chỉ được tạo trực tiếp trong DB, không cho tự đăng ký qua API công khai
        if (request.getRole() != Role.CANDIDATE && request.getRole() != Role.EMPLOYER) {
            throw new IllegalArgumentException("Vai trò đăng ký không hợp lệ (chỉ Ứng viên hoặc Nhà tuyển dụng).");
        }
        if (request.getRole() == Role.CANDIDATE) {
            if (request.getFullName() == null || request.getFullName().trim().isEmpty()) {
                throw new IllegalArgumentException("Họ và tên không được để trống đối với vai trò Ứng viên.");
            }
        } else if (request.getRole() == Role.EMPLOYER) {
            if (request.getCompanyName() == null || request.getCompanyName().trim().isEmpty()) {
                throw new IllegalArgumentException("Tên doanh nghiệp không được để trống đối với Nhà tuyển dụng.");
            }
        }
    }

    // =====================================================================
    // Đăng nhập (+ bước 2 khi bật MFA)
    // =====================================================================

    @Override
    @Transactional
    public AuthResponse login(LoginRequest request) {
        EmailAddress emailAddress = new EmailAddress(request.getEmail());
        // Sai mật khẩu nhiều lần với cùng email → tạm chặn (429), kể cả email không tồn tại để không lộ tài khoản
        loginAttemptGuard.checkAllowed(emailAddress.value());

        User user = userRepository.findByEmail(emailAddress.value()).orElse(null);
        if (user == null || !passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            loginAttemptGuard.recordFailure(emailAddress.value());
            throw new AuthenticationFailedException(INVALID_LOGIN);
        }
        ensureNotBanned(user);

        if (!user.isMfaEnabled()) {
            loginAttemptGuard.reset(emailAddress.value());
            return buildSession(user);
        }

        // Bật MFA: mật khẩu đúng mới chỉ là bước 1. Gửi mã 6 số qua email, trả mfaToken để client gọi bước 2.
        LocalDateTime now = LocalDateTime.now();
        oneTimeCodeRepository.invalidateActive(user.getId(), OneTimeCodePurpose.LOGIN_MFA, now);
        String mfaToken = OneTimeSecrets.randomToken();
        String code = OneTimeSecrets.randomDigits();
        oneTimeCodeRepository.save(OneTimeCode.issue(user.getId(), OneTimeCodePurpose.LOGIN_MFA,
                OneTimeSecrets.sha256(mfaToken), OneTimeSecrets.sha256(code), now, mfaCodeMinutes));

        // Không gửi được mã thì người dùng không đăng nhập được -> báo lỗi rõ ràng (EmailDeliveryException -> 503)
        emailSenderPort.send(user.getEmail().value(), "Mã đăng nhập Worklify: " + code,
                "Xin chào,\n\n"
                        + "Mã xác thực đăng nhập Worklify của bạn là: " + code + "\n\n"
                        + "Mã có hiệu lực trong " + mfaCodeMinutes + " phút và chỉ dùng được một lần.\n"
                        + "Nếu bạn không đăng nhập, hãy đổi mật khẩu ngay vì có thể mật khẩu của bạn đã bị lộ.\n\n"
                        + "Worklify");

        return AuthResponse.builder()
                .mfaRequired(true)
                .mfaToken(mfaToken)
                .mfaEmailHint(OneTimeSecrets.maskEmail(user.getEmail().value()))
                .build();
    }

    @Override
    // Nhập sai mã vẫn phải lưu số lần sai (không rollback khi ném lỗi "mã không đúng")
    @Transactional(noRollbackFor = IllegalArgumentException.class)
    public AuthResponse verifyMfa(MfaVerifyRequest request) {
        LocalDateTime now = LocalDateTime.now();
        OneTimeCode challenge = oneTimeCodeRepository
                .findByTokenHashAndPurpose(OneTimeSecrets.sha256(request.getMfaToken()), OneTimeCodePurpose.LOGIN_MFA)
                .filter(c -> c.isUsable(now))
                .orElseThrow(() -> new IllegalArgumentException(MFA_SESSION_EXPIRED));

        if (!OneTimeSecrets.hashEquals(challenge.getCodeHash(), OneTimeSecrets.sha256(request.getCode()))) {
            int remaining = challenge.registerFailedAttempt();
            oneTimeCodeRepository.save(challenge);
            // Tính như một lần đăng nhập sai: nếu không, biết mật khẩu là xin mã mới liên tục để dò mã 6 số
            userRepository.findById(challenge.getUserId())
                    .ifPresent(u -> loginAttemptGuard.recordFailure(u.getEmail().value()));
            throw new IllegalArgumentException(remaining > 0
                    ? "Mã xác thực không đúng. Bạn còn " + remaining + " lần thử."
                    : "Nhập sai quá nhiều lần. " + MFA_SESSION_EXPIRED);
        }

        challenge.markUsed(now);
        oneTimeCodeRepository.save(challenge);

        User user = userRepository.findById(challenge.getUserId())
                .orElseThrow(() -> new IllegalArgumentException(MFA_SESSION_EXPIRED));
        ensureNotBanned(user);
        loginAttemptGuard.reset(user.getEmail().value());
        return buildSession(user);
    }

    private void ensureNotBanned(User user) {
        if (user.getStatus() == UserStatus.BANNED) {
            throw new ForbiddenOperationException("Tài khoản của bạn đã bị khoá. Vui lòng liên hệ quản trị viên.");
        }
    }

    private AuthResponse buildSession(User user) {
        // Trích xuất tên hiển thị dựa trên role
        String displayName = user.getEmail().value().split("@")[0];

        if (user.getRole() == Role.CANDIDATE) {
            Optional<CandidateProfile> candidateOpt = candidateProfileRepository.findByUserId(user.getId());
            if (candidateOpt.isPresent() && candidateOpt.get().getFullName() != null) {
                displayName = candidateOpt.get().getFullName();
            }
        } else if (user.getRole() == Role.EMPLOYER) {
            Optional<CompanyProfile> companyOpt = companyProfileRepository.findByUserId(user.getId());
            if (companyOpt.isPresent() && companyOpt.get().getCompanyName() != null) {
                displayName = companyOpt.get().getCompanyName();
            }
        } else if (user.getRole() == Role.ADMIN) {
            displayName = "Ban Quản Trị";
        }

        String token = tokenProviderPort.generateToken(
                user.getEmail().value(), user.getRole().name(), user.getId()
        );

        return AuthResponse.builder()
                .accessToken(token)
                .userId(user.getId())
                .role(user.getRole())
                .email(user.getEmail().value())
                .fullName(displayName)
                .mfaEnabled(user.isMfaEnabled())
                // Khớp thời hạn thật của JWT (trước đây ghi cứng 3600 trong khi token sống 24 giờ)
                .expiresIn(tokenProviderPort.getExpirationTimeMs() / 1000)
                .build();
    }

    // =====================================================================
    // Bật / tắt MFA
    // =====================================================================

    @Override
    @Transactional
    public void enableMfa(Long userId, ConfirmPasswordRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Người dùng không tồn tại trên hệ thống."));
        // Bật hay tắt đều đổi cách đăng nhập: hỏi lại mật khẩu, tránh ai đó dùng máy đang đăng nhập sẵn
        requireCurrentPassword(user, request.getPassword());
        user.enableMfa();
        userRepository.save(user);
    }

    @Override
    @Transactional
    public void disableMfa(Long userId, ConfirmPasswordRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Người dùng không tồn tại trên hệ thống."));
        requireCurrentPassword(user, request.getPassword());
        user.disableMfa();
        userRepository.save(user);
        oneTimeCodeRepository.invalidateActive(userId, OneTimeCodePurpose.LOGIN_MFA, LocalDateTime.now());
    }

    /** Người đang đăng nhập nhập lại mật khẩu; sai nhiều lần thì chặn, dùng chung bộ đếm với đăng nhập. */
    private void requireCurrentPassword(User user, String password) {
        String email = user.getEmail().value();
        loginAttemptGuard.checkAllowed(email);
        if (!passwordEncoder.matches(password, user.getPasswordHash())) {
            loginAttemptGuard.recordFailure(email);
            throw new IllegalArgumentException("Mật khẩu hiện tại không chính xác.");
        }
        loginAttemptGuard.reset(email);
    }

    // =====================================================================
    // Quên / đặt lại / đổi mật khẩu
    // =====================================================================

    @Override
    @Transactional
    public void forgotPassword(String email) {
        EmailAddress emailAddress = new EmailAddress(email);

        // Không báo "email không tồn tại" để tránh dò tài khoản; luôn trả về thành công.
        userRepository.findByEmail(emailAddress.value()).ifPresent(user -> {
            LocalDateTime now = LocalDateTime.now();
            // Mỗi lần yêu cầu chỉ link mới nhất dùng được
            oneTimeCodeRepository.invalidateActive(user.getId(), OneTimeCodePurpose.PASSWORD_RESET, now);
            String token = OneTimeSecrets.randomToken();
            oneTimeCodeRepository.save(OneTimeCode.issue(user.getId(), OneTimeCodePurpose.PASSWORD_RESET,
                    OneTimeSecrets.sha256(token), null, now, passwordResetMinutes));

            String link = frontendBaseUrl.replaceAll("/+$", "") + "/auth/reset-password?token=" + token;
            try {
                emailSenderPort.send(user.getEmail().value(), "Đặt lại mật khẩu Worklify",
                        "Xin chào,\n\n"
                                + "Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản Worklify của bạn.\n"
                                + "Mở liên kết sau để đặt mật khẩu mới (hiệu lực " + passwordResetMinutes + " phút, dùng một lần):\n\n"
                                + link + "\n\n"
                                + "Nếu bạn không yêu cầu, hãy bỏ qua email này; mật khẩu hiện tại vẫn giữ nguyên.\n\n"
                                + "Worklify");
            } catch (EmailDeliveryException e) {
                // Không báo lỗi ra ngoài: báo lỗi chỉ khi email có tài khoản sẽ làm lộ email nào đã đăng ký.
                log.error("Không gửi được email đặt lại mật khẩu cho userId={}", user.getId(), e);
            }
        });
    }

    @Override
    @Transactional
    public void resetPassword(ResetPasswordRequest request) {
        LocalDateTime now = LocalDateTime.now();
        OneTimeCode reset = oneTimeCodeRepository
                .findByTokenHashAndPurpose(OneTimeSecrets.sha256(request.getToken()), OneTimeCodePurpose.PASSWORD_RESET)
                .filter(c -> c.isUsable(now))
                .orElseThrow(() -> new IllegalArgumentException(
                        "Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu liên kết mới."));

        User user = userRepository.findById(reset.getUserId())
                .orElseThrow(() -> new ResourceNotFoundException("Người dùng không tồn tại trên hệ thống."));
        PasswordPolicy.check(request.getNewPassword(), user.getEmail().value());

        user.updatePassword(passwordEncoder.encode(request.getNewPassword()));
        userRepository.save(user);
        reset.markUsed(now);
        oneTimeCodeRepository.save(reset);
        // Đổi mật khẩu xong thì huỷ mọi link reset khác và mã đăng nhập đang chờ
        oneTimeCodeRepository.invalidateActive(user.getId(), OneTimeCodePurpose.PASSWORD_RESET, now);
        oneTimeCodeRepository.invalidateActive(user.getId(), OneTimeCodePurpose.LOGIN_MFA, now);
    }

    @Override
    @Transactional
    public AuthResponse changePassword(Long userId, ChangePasswordRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Người dùng không tồn tại trên hệ thống."));

        PasswordPolicy.check(request.getNewPassword(), user.getEmail().value());
        requireCurrentPassword(user, request.getOldPassword());
        if (request.getNewPassword().equals(request.getOldPassword())) {
            throw new IllegalArgumentException("Mật khẩu mới phải khác mật khẩu hiện tại.");
        }

        user.updatePassword(passwordEncoder.encode(request.getNewPassword()));
        userRepository.save(user);
        oneTimeCodeRepository.invalidateActive(userId, OneTimeCodePurpose.PASSWORD_RESET, LocalDateTime.now());
        // Token cũ (kể cả của thiết bị này) đã hết hiệu lực vì cấp trước passwordChangedAt: cấp token mới
        return buildSession(user);
    }
}
