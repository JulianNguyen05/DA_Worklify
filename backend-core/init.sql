-- =========================================
-- 1. CREATE DATABASE & USER CHO WORKLIFY
-- =========================================
CREATE DATABASE IF NOT EXISTS worklify_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Tạo User riêng cho hệ thống Worklify (Nên đổi mật khẩu khi đưa lên production)
CREATE USER IF NOT EXISTS 'worklify'@'%' IDENTIFIED BY 'worklify_password';
GRANT ALL PRIVILEGES ON worklify_db.* TO 'worklify'@'%';
FLUSH PRIVILEGES;

USE worklify_db;

-- =========================================
-- 2. SCHEMA — cập nhật khớp với dữ liệu thực tế trên phpMyAdmin (09/07/2026)
-- Thay đổi so với bản init.sql cũ:
--   + Thêm 8 bảng: candidate_educations, candidate_experiences, candidate_projects,
--     candidate_certifications, candidate_activities, candidate_awards,
--     candidate_hobbies, candidate_languages
--   + Thêm bảng reference_values, reference_value_suggestions (thay cho bảng "skills" cũ)
--   + Thêm bảng candidate_profile_layouts (MỚI — sandbox kéo-thả ProfilePage)
--   + candidate_profiles: thêm avatar_url, headline, email_contact, website_url,
--     linkedin_url, github_url
--   + candidate_skills: skill_id giờ trỏ tới reference_values thay vì bảng skills cũ
--   + cv_documents: thay raw_text bằng cv_data (JSON) + thumbnail_path
--   + applications: status_note + status_updated_at (lời nhắn NTD kèm lần đổi trạng thái gần nhất),
--     attempt_no + withdrawn_at (rút đơn giữ lịch sử, nộp lại tối đa 3 lần)
--   + job_postings: industry (lĩnh vực của tin)
-- =========================================

-- ============================================================
-- worklify_db — CREATE TABLE khớp đúng cấu hình hiện tại trên phpMyAdmin
-- (gộp PRIMARY KEY / AUTO_INCREMENT / FOREIGN KEY inline thay vì tách ALTER TABLE
--  như file phpMyAdmin export, để dễ đọc và chạy lại)
-- Thứ tự bảng tôn trọng phụ thuộc khóa ngoại.
-- ============================================================

SET FOREIGN_KEY_CHECKS = 0;

-- demo_products: bảng thử nghiệm cũ, không còn dùng; vẫn để trong lệnh DROP để dọn ở DB cũ.
DROP TABLE IF EXISTS job_alert_queue, job_match_alerts, job_alert_settings, interviews, applications, saved_jobs, job_postings, cv_documents,
    candidate_profile_layouts, candidate_languages, candidate_hobbies, candidate_awards,
    candidate_activities, candidate_certifications, candidate_projects, candidate_experiences,
    candidate_educations, candidate_skills, reference_value_suggestions, reference_values,
    candidate_profiles, company_likes, company_profiles, system_logs, demo_products, users;

-- =========================================
-- USERS
-- =========================================
CREATE TABLE users (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    email           VARCHAR(191) NOT NULL UNIQUE,
    phone           VARCHAR(20),
    password_hash   VARCHAR(255) NOT NULL,
    password_changed_at DATETIME(6) NULL,
    role            VARCHAR(50) NOT NULL COMMENT 'ADMIN, EMPLOYER, CANDIDATE',
    status          VARCHAR(50) DEFAULT 'ACTIVE' COMMENT 'ACTIVE, INACTIVE, BANNED',
    is_mfa_enabled  BOOLEAN DEFAULT FALSE,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =========================================
-- EMPLOYER
-- =========================================
CREATE TABLE company_profiles (
    id                    BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id               BIGINT NOT NULL,
    company_name          VARCHAR(255) NOT NULL,
    logo_url              VARCHAR(500),
    website               VARCHAR(255),
    description           TEXT,
    verification_status   VARCHAR(50) DEFAULT 'PENDING' COMMENT 'PENDING, APPROVED, REJECTED',
    rejection_reason      VARCHAR(1000) NULL COMMENT 'Lý do admin từ chối lần gần nhất',
    industry              VARCHAR(100) NULL COMMENT 'Lĩnh vực hoạt động',
    company_size          VARCHAR(20) NULL COMMENT '1-9, 10-49, 50-99, 100-499, 500-999, 1000+',
    founded_year          INT NULL,
    address               VARCHAR(255) NULL COMMENT 'Địa chỉ trụ sở',
    CONSTRAINT fk_company_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE company_likes (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id     BIGINT NOT NULL,
    company_id  BIGINT NOT NULL,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY unique_user_company (user_id, company_id),
    CONSTRAINT fk_like_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_like_company FOREIGN KEY (company_id) REFERENCES company_profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =========================================
-- CANDIDATE — PROFILE
-- =========================================
CREATE TABLE candidate_profiles (
    id             BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id        BIGINT NOT NULL,
    full_name      VARCHAR(255) NOT NULL,
    avatar_url     VARCHAR(500) COMMENT 'Ảnh đại diện',
    headline       VARCHAR(255) COMMENT 'Chức danh / vị trí mong muốn',
    phone          VARCHAR(20),
    email_contact  VARCHAR(191) COMMENT 'Email liên hệ, có thể khác email đăng nhập',
    gender         VARCHAR(20),
    dob            DATE,
    address        VARCHAR(500),
    website_url    VARCHAR(255) COMMENT 'Website / portfolio cá nhân',
    linkedin_url   VARCHAR(255),
    github_url     VARCHAR(255),
    summary        TEXT,
    CONSTRAINT fk_candidate_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =========================================
-- REFERENCE DATA — dùng chung cho SKILL / LANGUAGE / ... (dropdown động)
-- =========================================
CREATE TABLE reference_values (
    id    BIGINT AUTO_INCREMENT PRIMARY KEY,
    type  VARCHAR(50) NOT NULL,
    name  VARCHAR(255) NOT NULL,
    UNIQUE KEY uq_type_name (type, name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE reference_value_suggestions (
    id                          BIGINT AUTO_INCREMENT PRIMARY KEY,
    type                        VARCHAR(50) NOT NULL,
    name                        VARCHAR(255) NOT NULL,
    requested_by_user_id        BIGINT NOT NULL,
    request_type                VARCHAR(20) NOT NULL DEFAULT 'CREATE' COMMENT 'CREATE, EDIT, DELETE',
    target_reference_value_id   BIGINT NULL COMMENT 'null nếu CREATE; bắt buộc nếu EDIT/DELETE',
    status                      VARCHAR(20) NOT NULL DEFAULT 'PENDING' COMMENT 'PENDING, APPROVED, REJECTED',
    reviewed_by_admin_id        BIGINT,
    review_note                 VARCHAR(500),
    created_at                  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    reviewed_at                 TIMESTAMP NULL,
    CONSTRAINT fk_suggestion_user FOREIGN KEY (requested_by_user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_suggestion_target FOREIGN KEY (target_reference_value_id) REFERENCES reference_values(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =========================================
-- CANDIDATE — CÁC BLOCK DANH SÁCH
-- =========================================
CREATE TABLE candidate_skills (
    candidate_id  BIGINT NOT NULL,
    skill_id      BIGINT NOT NULL,
    level         VARCHAR(50),
    years_of_ex   INT DEFAULT 0,
    note          VARCHAR(255),
    display_order INT DEFAULT 0,
    PRIMARY KEY (candidate_id, skill_id),
    CONSTRAINT fk_cs_candidate FOREIGN KEY (candidate_id) REFERENCES candidate_profiles(id) ON DELETE CASCADE,
    CONSTRAINT fk_cs_skill FOREIGN KEY (skill_id) REFERENCES reference_values(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE candidate_educations (
    id             BIGINT AUTO_INCREMENT PRIMARY KEY,
    candidate_id   BIGINT NOT NULL,
    school_name    VARCHAR(255) NOT NULL,
    major          VARCHAR(255),
    degree         VARCHAR(100) COMMENT 'Trung cấp, Cao đẳng, Đại học, Thạc sĩ, Tiến sĩ,... (dropdown cố định)',
    start_date     DATE,
    end_date       DATE,
    is_current     BOOLEAN DEFAULT FALSE,
    gpa            DECIMAL(3,2),
    description    TEXT,
    display_order  INT DEFAULT 0,
    created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_edu_candidate FOREIGN KEY (candidate_id) REFERENCES candidate_profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE candidate_experiences (
    id               BIGINT AUTO_INCREMENT PRIMARY KEY,
    candidate_id     BIGINT NOT NULL,
    company_name     VARCHAR(255) NOT NULL,
    position         VARCHAR(255),
    employment_type  VARCHAR(50) COMMENT 'FULL_TIME, PART_TIME, INTERNSHIP, FREELANCE (dropdown cố định)',
    location         VARCHAR(255),
    start_date       DATE,
    end_date         DATE,
    is_current       BOOLEAN DEFAULT FALSE,
    description      TEXT,
    display_order    INT DEFAULT 0,
    created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_exp_candidate FOREIGN KEY (candidate_id) REFERENCES candidate_profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE candidate_projects (
    id             BIGINT AUTO_INCREMENT PRIMARY KEY,
    candidate_id   BIGINT NOT NULL,
    project_name   VARCHAR(255) NOT NULL,
    role           VARCHAR(255),
    tech_stack     VARCHAR(500) COMMENT 'Danh sách công nghệ, phân tách bởi dấu phẩy',
    project_url    VARCHAR(500),
    start_date     DATE,
    end_date       DATE,
    is_current     BOOLEAN DEFAULT FALSE,
    description    TEXT,
    display_order  INT DEFAULT 0,
    created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_proj_candidate FOREIGN KEY (candidate_id) REFERENCES candidate_profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE candidate_certifications (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    candidate_id    BIGINT NOT NULL,
    name            VARCHAR(255) NOT NULL,
    issuing_org     VARCHAR(255),
    issue_date      DATE,
    expiry_date     DATE,
    credential_id   VARCHAR(255),
    credential_url  VARCHAR(500),
    display_order   INT DEFAULT 0,
    CONSTRAINT fk_cert_candidate FOREIGN KEY (candidate_id) REFERENCES candidate_profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE candidate_activities (
    id             BIGINT AUTO_INCREMENT PRIMARY KEY,
    candidate_id   BIGINT NOT NULL,
    organization   VARCHAR(255) NOT NULL,
    role           VARCHAR(255),
    start_date     DATE,
    end_date       DATE,
    is_current     BOOLEAN DEFAULT FALSE,
    description    TEXT,
    display_order  INT DEFAULT 0,
    CONSTRAINT fk_act_candidate FOREIGN KEY (candidate_id) REFERENCES candidate_profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE candidate_awards (
    id             BIGINT AUTO_INCREMENT PRIMARY KEY,
    candidate_id   BIGINT NOT NULL,
    title          VARCHAR(255) NOT NULL,
    issuer         VARCHAR(255),
    awarded_date   DATE,
    description    TEXT,
    display_order  INT DEFAULT 0,
    CONSTRAINT fk_award_candidate FOREIGN KEY (candidate_id) REFERENCES candidate_profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE candidate_hobbies (
    id             BIGINT AUTO_INCREMENT PRIMARY KEY,
    candidate_id   BIGINT NOT NULL,
    name           VARCHAR(255) NOT NULL,
    display_order  INT DEFAULT 0,
    CONSTRAINT fk_hobby_candidate FOREIGN KEY (candidate_id) REFERENCES candidate_profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE candidate_languages (
    id             BIGINT AUTO_INCREMENT PRIMARY KEY,
    candidate_id   BIGINT NOT NULL,
    language_id    BIGINT NOT NULL,
    proficiency    VARCHAR(50) COMMENT 'Cơ bản, Trung cấp, Thành thạo, Bản ngữ (dropdown cố định)',
    display_order  INT DEFAULT 0,
    UNIQUE KEY uq_candidate_language (candidate_id, language_id),
    CONSTRAINT fk_lang_candidate FOREIGN KEY (candidate_id) REFERENCES candidate_profiles(id) ON DELETE CASCADE,
    CONSTRAINT fk_lang_ref FOREIGN KEY (language_id) REFERENCES reference_values(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =========================================
-- CANDIDATE — PROFILE LAYOUT (SANDBOX KÉO-THẢ) — [MỚI - Tiến độ 3]
-- =========================================
CREATE TABLE candidate_profile_layouts (
    id             BIGINT AUTO_INCREMENT PRIMARY KEY,
    candidate_id   BIGINT NOT NULL,
    block_type     VARCHAR(50) NOT NULL COMMENT 'PERSONAL_INFO, AVATAR, SOCIAL_LINKS, ACTIVITY, AWARD, SKILL, CERTIFICATION, EDUCATION, EXPERIENCE, HOBBY, LANGUAGE, PROJECT',
    position       INT NOT NULL DEFAULT 0,
    visible        BOOLEAN NOT NULL DEFAULT TRUE,
    created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_candidate_block (candidate_id, block_type),
    CONSTRAINT fk_layout_candidate FOREIGN KEY (candidate_id) REFERENCES candidate_profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =========================================
-- CV DOCUMENTS — thuộc CV Builder (không thay đổi ở phase ProfilePage)
-- =========================================
CREATE TABLE cv_documents (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    candidate_id    BIGINT NOT NULL,
    file_name       VARCHAR(255),
    file_path       VARCHAR(500),
    cv_data         JSON COMMENT 'Lưu toàn bộ state của CV Builder (layout, content, settings)',
    is_generated    BOOLEAN DEFAULT FALSE,
    thumbnail_path  VARCHAR(500),
    digital_pdf_path VARCHAR(500) COMMENT 'File PDF xuất từ CV Builder (có nhúng JSON dữ liệu CV)',
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_cv_candidate FOREIGN KEY (candidate_id) REFERENCES candidate_profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =========================================
-- JOB
-- =========================================
CREATE TABLE job_postings (
    id             BIGINT AUTO_INCREMENT PRIMARY KEY,
    company_id     BIGINT NOT NULL,
    title          VARCHAR(255) NOT NULL,
    description    TEXT NOT NULL,
    requirements   TEXT,
    salary_range   VARCHAR(100),
    salary_min     INT NULL COMMENT 'Lương tối thiểu (triệu VNĐ/tháng), dùng để lọc',
    salary_max     INT NULL COMMENT 'Lương tối đa (triệu VNĐ/tháng), dùng để lọc',
    location       VARCHAR(255),
    work_type      VARCHAR(50),
    status         VARCHAR(50) DEFAULT 'PENDING' COMMENT 'PENDING, ACTIVE, CLOSED, REJECTED',
    rejection_reason VARCHAR(1000) NULL COMMENT 'Lý do admin từ chối lần gần nhất',
    created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at     TIMESTAMP NULL,
    industry       VARCHAR(100) NULL COMMENT 'Lĩnh vực (danh sách cố định JobIndustry), dùng để lọc',
    approved_at    TIMESTAMP NULL COMMENT 'Lần admin duyệt gần nhất; có thì đóng rồi mở lại không phải duyệt lại',
    INDEX idx_job_company_status (company_id, status),
    INDEX idx_job_status_expires (status, expires_at),
    CONSTRAINT fk_job_company FOREIGN KEY (company_id) REFERENCES company_profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE saved_jobs (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    candidate_id  BIGINT NOT NULL,
    job_id        BIGINT NOT NULL,
    saved_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY unique_candidate_job (candidate_id, job_id),
    -- candidate_id là id người dùng (users.id) của ứng viên, không phải candidate_profiles.id
    CONSTRAINT fk_saved_candidate FOREIGN KEY (candidate_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_saved_job FOREIGN KEY (job_id) REFERENCES job_postings(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =========================================
-- APPLICATIONS
-- =========================================
CREATE TABLE applications (
    id             BIGINT AUTO_INCREMENT PRIMARY KEY,
    candidate_id   BIGINT NOT NULL,
    job_id         BIGINT NOT NULL,
    cv_id          BIGINT,
    cover_letter   TEXT,
    status         VARCHAR(50) DEFAULT 'PENDING' COMMENT 'PENDING, REVIEWED, INTERVIEW_SCHEDULED, ACCEPTED, REJECTED, WITHDRAWN',
    applied_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status_note    TEXT COMMENT 'Lời nhắn của NTD kèm lần đổi trạng thái gần nhất',
    status_updated_at TIMESTAMP NULL,
    -- Nộp lại sau khi rút / bị từ chối là một dòng mới; tối đa 3 lần mỗi tin
    attempt_no     INT NOT NULL DEFAULT 1 COMMENT 'Lần nộp thứ mấy vào tin này',
    withdrawn_at   TIMESTAMP NULL COMMENT 'Thời điểm ứng viên rút đơn (status = WITHDRAWN)',
    UNIQUE KEY uk_app_job_candidate_attempt (job_id, candidate_id, attempt_no),
    INDEX idx_app_candidate (candidate_id, applied_at),
    -- candidate_id là id người dùng (users.id) của ứng viên, không phải candidate_profiles.id
    CONSTRAINT fk_app_candidate FOREIGN KEY (candidate_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_app_job FOREIGN KEY (job_id) REFERENCES job_postings(id) ON DELETE CASCADE,
    CONSTRAINT fk_app_cv FOREIGN KEY (cv_id) REFERENCES cv_documents(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =========================================
-- SYSTEM
-- =========================================
CREATE TABLE system_logs (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id     BIGINT,
    action      VARCHAR(255) NOT NULL,
    details     TEXT,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_log_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Mã dùng một lần: link đặt lại mật khẩu (PASSWORD_RESET) và mã đăng nhập 2 lớp gửi qua email (LOGIN_MFA).
-- Chỉ lưu SHA-256 của mã, không lưu mã gốc.
CREATE TABLE one_time_codes (
    id               BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id          BIGINT NOT NULL,
    purpose          VARCHAR(30) NOT NULL COMMENT 'PASSWORD_RESET, LOGIN_MFA',
    token_hash       VARCHAR(64) NOT NULL UNIQUE,
    code_hash        VARCHAR(64),
    expires_at       DATETIME NOT NULL,
    used_at          DATETIME,
    failed_attempts  INT NOT NULL DEFAULT 0,
    created_at       DATETIME NOT NULL,
    INDEX idx_otc_user_purpose (user_id, purpose),
    CONSTRAINT fk_otc_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;

-- =========================================
-- GÓI DỊCH VỤ (Pro / Premium), thanh toán giả lập
-- =========================================
CREATE TABLE IF NOT EXISTS subscriptions (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id     BIGINT NOT NULL,
    tier        VARCHAR(20) NOT NULL COMMENT 'FREE, PRO, PREMIUM (hết hạn thì coi như FREE)',
    started_at  DATETIME(6) NULL,
    expires_at  DATETIME(6) NULL,
    updated_at  DATETIME(6) NULL,
    UNIQUE KEY uk_subscription_user (user_id),
    CONSTRAINT fk_subscription_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payment_transactions (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id      BIGINT NOT NULL,
    tier         VARCHAR(20) NOT NULL,
    months       INT NOT NULL,
    amount       BIGINT NOT NULL COMMENT 'VNĐ',
    status       VARCHAR(20) NOT NULL COMMENT 'PENDING, PAID, CANCELLED',
    provider     VARCHAR(30) NOT NULL COMMENT 'SIMULATED (giả lập)',
    provider_ref VARCHAR(100) NULL,
    created_at   DATETIME(6) NOT NULL,
    paid_at      DATETIME(6) NULL,
    KEY idx_payment_user (user_id, created_at),
    CONSTRAINT fk_payment_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS feature_usages (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id    BIGINT NOT NULL,
    feature    VARCHAR(50) NOT NULL,
    period     VARCHAR(7) NOT NULL COMMENT 'yyyy-MM',
    used_count INT NOT NULL DEFAULT 0,
    UNIQUE KEY uk_feature_usage (user_id, feature, period),
    CONSTRAINT fk_usage_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Chatbot: lịch sử trò chuyện (mỗi cuộc trò chuyện thuộc một người dùng; tin nhắn lưu id tin tuyển dụng đã gợi ý)
CREATE TABLE IF NOT EXISTS chat_conversations (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id    BIGINT NOT NULL,
    title      VARCHAR(100) NOT NULL,
    created_at DATETIME(6) NOT NULL,
    updated_at DATETIME(6) NOT NULL,
    KEY idx_chat_conv_user (user_id, updated_at),
    CONSTRAINT fk_chat_conv_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS chat_messages (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    conversation_id BIGINT NOT NULL,
    sender          VARCHAR(20) NOT NULL COMMENT 'USER | ASSISTANT',
    content         TEXT NOT NULL,
    job_ids         VARCHAR(255) NULL COMMENT 'id tin tuyển dụng đã gợi ý, phân tách bằng dấu phẩy',
    created_at      DATETIME(6) NOT NULL,
    KEY idx_chat_msg_conv (conversation_id, created_at),
    CONSTRAINT fk_chat_msg_conv FOREIGN KEY (conversation_id) REFERENCES chat_conversations(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Thông báo trong ứng dụng (chuông ở thanh trên); read_at NULL = chưa đọc
CREATE TABLE IF NOT EXISTS notifications (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id    BIGINT NOT NULL,
    title      VARCHAR(255) NOT NULL,
    message    VARCHAR(1000) NULL,
    link       VARCHAR(255) NULL,
    created_at DATETIME(6) NOT NULL,
    read_at    DATETIME(6) NULL,
    KEY idx_notification_user (user_id, id),
    CONSTRAINT fk_notification_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Lịch phỏng vấn: mỗi đơn tối đa một lịch, đổi lịch là sửa dòng đó (revision tăng dần)
CREATE TABLE IF NOT EXISTS interviews (
    id                BIGINT AUTO_INCREMENT PRIMARY KEY,
    application_id    BIGINT NOT NULL,
    scheduled_at      DATETIME(6) NOT NULL,
    duration_minutes  INT NOT NULL,
    mode              VARCHAR(20) NOT NULL COMMENT 'ONLINE, ONSITE, PHONE',
    location          VARCHAR(500) NULL COMMENT 'Địa chỉ hoặc link họp',
    note              VARCHAR(1000) NULL,
    status            VARCHAR(30) NOT NULL COMMENT 'PROPOSED, CONFIRMED, CHANGE_REQUESTED',
    candidate_message VARCHAR(1000) NULL,
    responded_at      DATETIME(6) NULL,
    remind_at         DATETIME(6) NULL COMMENT 'Thời điểm cần nhắc lịch, NULL = không cần hoặc đã nhắc',
    revision          INT NOT NULL,
    created_at        DATETIME(6) NOT NULL,
    UNIQUE KEY uk_interview_application (application_id),
    KEY idx_interview_remind (remind_at),
    CONSTRAINT fk_interview_application FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Báo việc hợp: tin vừa mở chờ chấm điểm (xong thì xoá dòng), tin đã báo cho từng ứng viên, cài đặt nhận báo
CREATE TABLE IF NOT EXISTS job_alert_queue (
    job_id          BIGINT PRIMARY KEY,
    version         INT NOT NULL,
    attempts        INT NOT NULL,
    requested_at    DATETIME(6) NOT NULL,
    next_attempt_at DATETIME(6) NOT NULL,
    KEY idx_job_alert_queue_next (next_attempt_at),
    CONSTRAINT fk_job_alert_queue_job FOREIGN KEY (job_id) REFERENCES job_postings(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS job_match_alerts (
    id             BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id        BIGINT NOT NULL,
    job_id         BIGINT NOT NULL,
    score          INT NOT NULL COMMENT 'Điểm lúc báo, thang 0-100',
    missing_skills VARCHAR(500) NULL,
    created_at     DATETIME(6) NOT NULL,
    emailed_at     DATETIME(6) NULL COMMENT 'NULL = chưa đưa vào email gộp',
    UNIQUE KEY uk_job_match_alert (user_id, job_id),
    KEY idx_job_match_alert_email (emailed_at, created_at),
    CONSTRAINT fk_job_match_alert_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_job_match_alert_job FOREIGN KEY (job_id) REFERENCES job_postings(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS job_alert_settings (
    user_id       BIGINT PRIMARY KEY COMMENT 'Không có dòng = mặc định: bật, nhận email, từ 75 điểm',
    enabled       BIT(1) NOT NULL,
    email_enabled BIT(1) NOT NULL,
    min_score     INT NOT NULL,
    updated_at    DATETIME(6) NOT NULL,
    CONSTRAINT fk_job_alert_settings_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
