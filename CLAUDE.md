# CLAUDE.md

Worklify: nền tảng tuyển dụng việc làm với 3 vai trò `CANDIDATE`, `EMPLOYER`, `ADMIN`.
Đồ án môn học; tài liệu nghiệp vụ nằm trong `README.md` và file `.docx` ở gốc repo.

## Cấu trúc repo

- `backend-core/`: Java 21 + Spring Boot, Maven multi-module (DDD + Hexagonal).
- `frontend-app/`: React 18 + Vite 7 + Tailwind 4 (JavaScript/JSX, không dùng TypeScript).
- `backend-ml/`: Python 3.11 + FastAPI, dịch vụ AI (chấm điểm CV–JD, agent gợi ý sửa CV dùng LLM chạy trên máy qua Ollama (`qwen2.5:3b`, đổi bằng `OLLAMA_MODEL`), `/parser/extract` đọc CV từ PDF/ảnh bằng pypdfium2 + OCR Tesseract). Chỉ backend-core gọi vào, xác thực bằng header `X-Internal-Api-Key`; không kết nối thẳng DB. Xem `backend-ml/README.md`.
- `docker-compose.yml` (gốc): stack đầy đủ (MySQL, phpMyAdmin, backend-core, backend-ml, Ollama, frontend dev server). Dùng chung tên container với file của backend-core nên chỉ chạy một trong hai; xuất CV ra PDF (Playwright) không chạy trong container Alpine. Thư mục `.mvn/` bị gitignore nên Dockerfile backend-core build bằng image `maven`, không dùng `mvnw`.
- `backend-core/docker-compose.yml`: hạ tầng cho dev (MySQL 3307, phpMyAdmin 8089, Mailpit SMTP 1025 / giao diện 8025) và `include` `backend-ml/docker-compose.yml` (backend-ml 8000, Ollama 11434 — lần đầu phải `docker compose exec ollama ollama pull qwen2.5:3b`). Đây là file dùng khi chạy backend trên IDE. backend-ml chỉ được định nghĩa ở `backend-ml/docker-compose.yml`, sửa ở đó.
- `worklify_db.sql`, `backend-core/init.sql`: schema + dữ liệu mẫu.
- `backend-core/scripts/`: `seed-demo-data.mjs` tạo dữ liệu demo qua API (3 công ty, 6 tin, 8 ứng viên, 17 đơn; tài khoản `@demo.worklify.test`), `clean-demo-data.sql` xoá dữ liệu đó. Xem `backend-core/scripts/README.md`.
- `gom_code.py`: script gom code để debug, không thuộc ứng dụng.

## Lệnh thường dùng

Hạ tầng (chạy trong `backend-core/`):
```
docker compose up -d
```

Backend (chạy trong `backend-core/`):
```
./mvnw clean install -DskipTests
./mvnw spring-boot:run -pl api -Dspring-boot.run.profiles=dev
```
Swagger UI: http://localhost:8080/swagger-ui.html

Frontend (chạy trong `frontend-app/`):
```
npm install
npm run dev      # http://localhost:5173
npm run build
```

backend-ml: `docker compose up -d --build` (trong `backend-ml/`, hoặc `backend-core/` để chạy cùng hạ tầng); test chạy bằng `pytest` trong `backend-ml/` (máy dev không có Python thì chạy trong container `python:3.11-slim`).

Test: `./mvnw test` trong `backend-core/` (JUnit 5 + AssertJ + Mockito, khai báo ở pom gốc nên module nào cũng dùng được; test nằm ở `<module>/src/test/java`), `npm test` trong `frontend-app/` (Vitest, file ở `src/__tests__/`, alias `@/` dùng được). CI: `.github/workflows/ci.yml` chạy cả 3 bộ test (backend-core bằng `mvn` vì `.mvn/` bị gitignore, frontend test + build, backend-ml với `EMBEDDING_BACKEND=bow` + Tesseract) khi push lên `main` hoặc mở PR. Chưa có linter. Ngoài test, kiểm tra thay đổi bằng `./mvnw -q compile`, `npm run build`, rồi thử trên giao diện hoặc Swagger.

## Backend: kiến trúc và quy ước

Package gốc `com.worklify.<module>`. Chiều phụ thuộc: `api → application → domain`, `infrastructure → application, domain`.

- **domain**: model nghiệp vụ thuần (không annotation JPA), interface repository, domain event, `DomainPageable`. Không import Spring Data/JPA ở đây.
- **application**: theo từng nghiệp vụ (`auth`, `candidate`, `employer`, `job`, `jobapplication`, `admin`, `referencedata`, `matching`), mỗi nghiệp vụ có `dto/`, `service/` (interface) + `service/impl/`, `port/` (cổng ra ngoài như `CvParsingPort`, `FileStoragePort`, `CvPdfExportPort`). Exception dùng chung nằm ở `common/exception`.
- **infrastructure**: các adapter.
  - `persistence/entity` (JPA entity) + `persistence/mapper` (MapStruct) + `persistence/repository` (Spring Data) + `persistence/adapter` (`XxxRepositoryAdapter` implement interface repository của domain).
  - `security/` (JWT, `JwtAuthenticationFilter`), `config/SecurityConfig.java` (danh sách endpoint public).
  - `pdf/`: PDFBox đọc JSON nhúng trong CV PDF; Playwright render `/cv-print` của frontend ra PDF.
  - `client/`: gọi backend-ml (`worklify.ml.base-url`), mọi client đều gửi `X-Internal-Api-Key` — `MlCvParsingClient` (`/parser/extract`, chuyển nguyên lỗi 4xx của ML bằng `ResponseStatusException`, được `GlobalExceptionHandler` giữ đúng mã), `MlCvJdScoringClient` (`/scoring/cv-jd` và `/scoring/cv-jd/batch`, gửi `worklify.internal.api-key`). Lỗi từ ML ném `AiServiceException` → HTTP 503. DTO gửi sang ML phải có `@JsonInclude(NON_NULL)` (Pydantic không nhận `null` cho field danh sách).
  - `storage/LocalFileStorageService`: lưu file upload, phục vụ qua `/uploads/**` (đường dẫn đọc/xoá phải nằm trong thư mục gốc). File CV (`cv/`, `cv_digital_pdf/`, `cv_digital_pdfs/`, `cv_thumbnails/`) có thông tin cá nhân và tên đoán được nên **không** phục vụ công khai (`WebConfig.PublicUploadResolver` trả 404, so trên đường dẫn thật); đọc qua `GET /api/v1/files/cv/{cvId}` (PDF) và `/files/cv/{cvId}/thumbnail` (kiểm tra `canViewCv`). Ảnh tải lên (avatar, logo, ảnh xem trước CV) phải qua `application/common/upload/UploadedFiles.requireImage` (nhận PNG/JPEG/GIF/WebP theo byte đầu file, không tin đuôi/Content-Type) và lưu tên `randomName(ext)`; file cũ xoá bằng `UploadedFiles.deleteAfterCommit`.
- **api**: controller theo nghiệp vụ, `GlobalExceptionHandler`, `ApiResponse`.

Khi thêm một tính năng, đi theo thứ tự: model/repository ở domain → DTO + service + port ở application → entity/mapper/adapter ở infrastructure → controller ở api.

Quy ước controller:
- Route dạng `/api/v1/<resource>`; phân quyền bằng `@PreAuthorize("hasRole('EMPLOYER')")`.
- Luôn trả về `ApiResponse.success(data[, message])`; message viết bằng tiếng Việt.
- Có `@Tag(name = "N. Tên nhóm")` và `@Operation(summary = ...)` cho Swagger (tag được đánh số để sắp xếp).
- Dùng Lombok (`@RequiredArgsConstructor`, inject qua constructor) và `@Valid` cho request body.

Phân quyền theo chủ sở hữu: controller cũ vẫn nhận `userId`/`companyId`/`jobId` trên URL, nhưng đã được đối chiếu với người đăng nhập bằng bean `@accessControl` (`application/common/security/AccessControlService`) trong `@PreAuthorize`, ví dụ `@PreAuthorize("hasRole('EMPLOYER') and @accessControl.ownsCompany(#companyId, authentication.name)")` (có `isSelf`, `ownsCompany`, `ownsJob`, `canViewApplication`, `canViewCv`). Tên tham số đọc được nhờ `<parameters>true</parameters>` trong `pom.xml` gốc. Endpoint mới nên lấy người dùng từ `Principal` (`principal.getName()` = email, `accessControl.requireUserId(email)`) như `MatchingController`/`SavedJobController`. Service ném `ForbiddenOperationException` (→ 403); `AccessDeniedException` → 403; chưa đăng nhập/token hỏng/tài khoản bị khoá → 401 (entry point trong `SecurityConfig`).

AI matching (`/api/v1/matching`): `GET /jobs/{jobId}/me` (ứng viên tự xem điểm), `GET /jobs/{jobId}/applications` (nhà tuyển dụng xếp hạng hồ sơ), `POST /jobs/{jobId}/me/advice` (agent gợi ý sửa hồ sơ, gọi backend-ml `/agent/cv-advice` → Ollama, mất 25–60 giây) và `POST /me/suggestions/apply` (ghi một gợi ý vào hồ sơ). `MatchingServiceImpl` cố ý không có `@Transactional` (xem comment trong class).

Validation: module `api` đã có `spring-boot-starter-validation`, `@Valid` + `@NotBlank`/`@Size`... trên DTO có tác dụng (lỗi → 400, message lỗi đầu tiên). Ràng buộc nghiệp vụ (trạng thái, quyền, hạn nộp) vẫn kiểm tra trong domain/service. `GlobalExceptionHandler` map: JSON hỏng/sai kiểu/thiếu tham số → 400, `IllegalStateException` (sai quy trình) → 409, `DataIntegrityViolationException` → 409, route không tồn tại → 404.

Nghiệp vụ tuyển dụng: tin chỉ nhận hồ sơ khi `ACTIVE` và chưa quá `expiresAt` (`JobPosting.isOpenForApplications`); tìm kiếm công khai lọc theo `keyword`, `location`, `workType`, `salaryMin`/`salaryMax` (triệu VNĐ, cột `salary_min`/`salary_max`, tin cũ được điền từ chuỗi `salary_range` lúc khởi động bởi `JobSalaryBackfillRunner`). Trạng thái đơn đi theo `ApplicationStatus.nextStatuses()` (PENDING → REVIEWED → INTERVIEW_SCHEDULED → ACCEPTED/REJECTED); ứng viên rút đơn (`DELETE /applications/{id}`) khi còn PENDING; lưu tin ở `/api/v1/saved-jobs`; NTD đóng tin ở `PATCH /jobs/employers/{companyId}/{jobId}/close`; admin mở khoá ở `PATCH /admin/users/{id}/unban`; không tự đăng ký được role ADMIN.

Kiểm duyệt (admin): công ty mới/sửa hồ sơ → `PENDING`; chỉ công ty `APPROVED` mới đăng tin được và hiện ở danh sách công khai `GET /employers?keyword=&page=&size=` (tìm theo tên, phân trang ở server, "đã thích" tính theo token). Trang công khai `GET /employers/company/{id}` trả 404 cho công ty chưa duyệt (trừ chủ doanh nghiệp/admin); `GET /employers/{userId}/profile` chỉ chủ/admin gọi được. Thích công ty: `POST /employers/{companyId}/like` (người đăng nhập, không nhận `userId`). `CompanyProfile.approve()/reject(reason)` và `JobPosting.publish()/reject(reason)` chỉ áp dụng cho bản đang chờ duyệt (sai trạng thái → 409), từ chối bắt buộc có lý do, lưu ở cột `rejection_reason` (NTD thấy ở trang hồ sơ / quản lý tin, giữ lại khi gửi duyệt lại, xoá khi được duyệt; ẩn ở trang công khai) và gửi email báo NTD (lỗi SMTP chỉ ghi log). Danh sách theo tab, phân trang phía server: `GET /admin/companies|jobs|suggestions?status=&page=&size=` trả `PageResponse` (`content`, `totalPages`...; `size` tối đa 100). Danh mục Kỹ năng/Ngôn ngữ (`reference_values`) admin sửa trực tiếp ở `/admin/reference-values` (kèm số hồ sơ đang dùng, chỉ xoá được khi chưa ai dùng); ứng viên xem đề xuất của mình ở `GET /candidates/{userId}/reference-values/suggestions`. Kỹ năng theo kiểu **hậu kiểm**: ứng viên gõ kỹ năng chưa có thì `CandidateServiceImpl.resolveOrAddSkill` thêm ngay vào danh mục và hồ sơ, kèm một đề xuất `CREATE` có `targetReferenceValueId` (`ReferenceValueSuggestion.recordAddedByCandidate`, `alreadyInCatalog()`); admin "Giữ" (approve, không tạo thêm) hoặc "Gộp / Gỡ" (reject kèm `replaceWithId` tuỳ chọn: chuyển các hồ sơ sang kỹ năng có sẵn hoặc gỡ, rồi xoá giá trị). Ứng viên chỉ còn gửi đề xuất thêm **ngôn ngữ** (chọn được sau khi duyệt); đề xuất sửa/xoá đã bỏ, admin sửa danh mục trực tiếp. Tin tuyển dụng không gắn kỹ năng theo danh mục; AI chấm điểm dùng tên kỹ năng dạng chữ. `AdminController` lấy admin đang đăng nhập từ `Principal` để ghi `system_logs` và người duyệt đề xuất. Báo cáo: `GET /admin/reports?type=USERS|JOBS|APPLICATIONS&from=&to=` (tối đa 366 ngày, SQL ở `infrastructure/persistence/report/AdminReportQueryAdapter` qua `AdminReportPort`); trang `admin/ReportExportPage` xem trước rồi xuất CSV (có BOM, chặn công thức Excel) hoặc in ra PDF bằng trình duyệt.

Xác thực: quên mật khẩu gửi link `{worklify.frontend.base-url}/auth/reset-password?token=...` qua email (`POST /auth/forgot-password` → `POST /auth/reset-password`, hiệu lực 30 phút, dùng một lần). Tài khoản bật MFA: `POST /auth/login` trả `mfaRequired` + `mfaToken` (chưa có JWT) và gửi mã 6 số qua email, client gọi `POST /auth/login/mfa` để lấy JWT (sai 5 lần thì huỷ mã); bật/tắt ở `/auth/{userId}/mfa/enable|disable` (tắt phải nhập mật khẩu). Mã lưu dạng SHA-256 trong bảng `one_time_codes` (`OneTimeCode`), email gửi qua `EmailSenderPort` → `infrastructure/mail/SmtpEmailSenderAdapter` (`spring.mail.*`, mặc định Mailpit `localhost:1025`; lỗi SMTP → `EmailDeliveryException` → 503, riêng quên mật khẩu thì chỉ ghi log để không lộ email nào có tài khoản).

Endpoint public (không cần JWT) được khai báo trong `SecurityConfig`: auth, swagger, `/uploads/**`, `GET /api/v1/jobs/**`, `GET /api/v1/employers/**`, `/api/internal/**` (tự bảo vệ bằng API key).

Cấu hình: `application.yml` (`ddl-auto: none`) và `application-dev.yml` (`ddl-auto: update`). Profile mặc định là `dev`. Dự án **không dùng message broker** (RabbitMQ/Kafka đã được gỡ bỏ), đừng thêm lại.

## Frontend: quy ước

- Alias `@/` → `src/` (xem `jsconfig.json`).
- `src/services/axiosClient.js`: axios instance, tự gắn `Bearer` token lấy từ `localStorage.user.accessToken`. baseURL lấy từ `VITE_API_BASE_URL` (đã gồm `/api/v1`, đặt trong `.env.development`), nên service chỉ gọi đường dẫn như `/jobs/search`. Nhận 401 khi có gửi token → xoá phiên và về `/auth/login`.
- `src/features/<domain>/<domain>Service.js`: object gom các hàm gọi API, trả về `response.data`.
- `src/pages/<role>/<PageName>/index.jsx`: trang theo vai trò (`public`, `auth`, `candidate`, `employer`, `admin`); `src/router/index.jsx`: định tuyến. Mỗi trang được tải lazy (tách mã theo trang) qua helper `page(() => import(...))` dùng thuộc tính `lazy` của React Router; thêm trang mới cũng khai báo như vậy, đừng `import` tĩnh trong router (sẽ kéo trang vào file JS chính). Layout và `NotFoundPage` nằm trong file chính; `components/layout/RootShell` là route gốc (thanh tiến trình khi đang tải mã trang).
- AI matching: `features/matching/matchingService.js`, `components/shared/MatchScore` (`MatchScoreBadge`, `MatchScoreCard`) và `components/shared/CvAdvicePanel` (trợ lý sửa hồ sơ, mở trong modal), dùng ở `pages/public/JobDetailPage` và `pages/employer/ApplicationListPage`.
- CV tải lên (file PDF có sẵn): nút "Tải CV có sẵn (PDF)" ở `CVManagerPage` → `POST /candidates/{userId}/cvs`; backend chỉ nhận file bắt đầu bằng `%PDF-`, lưu tên UUID ở `uploads/cv/{userId}/`, `cv_data` để trống (`isGenerated = false`). Dùng để ứng tuyển như CV tạo sẵn.
- File CV (PDF, ảnh xem trước) mở bằng `features/files/cvFileService.js` (`openCvPdf`, hook `useCvThumbnail`): tải blob có token qua `/files/cv/{cvId}` vì `<a>`/`<img>` không gửi được token; đừng ghép `getFileUrl` cho các đường dẫn CV. Xoá CV (`DELETE /candidates/{userId}/cvs/{cvId}`) bị chặn (409) khi CV còn nằm trong đơn chưa ACCEPTED/REJECTED (`applications.cv_id` là `ON DELETE SET NULL`), xoá được thì file bị xoá sau khi commit.
- Trang tổng quan NTD lấy số liệu từ `GET /applications/employers/me/dashboard` (số tin, số đơn theo trạng thái trên toàn công ty, `recent` đơn mới nhất).
- URL file tĩnh (logo, avatar, thumbnail, CV) luôn ghép bằng `getFileUrl` (`utils/fileUrl.js`, đọc `VITE_API_BASE_URL`); không viết cứng `http://localhost:8080`.
- Nhập CV từ file, hai luồng:
  - CV trơn (không có dữ liệu ẩn): nút "Nhập từ CV có sẵn" ở `pages/candidate/CVBuilderPage` → `candidateService.extractCv` → backend-ml `/parser/extract` → `mapParsedCvToCvData` (JSON snake_case).
  - PDF có JSON nhúng: nút "Nhập từ PDF có dữ liệu CV" (`CVTemplatesPage`, `CVManagerPage`) → `/cvs/import-digital-pdf` (`PdfBoxCvJsonExtractorAdapter`: `source` = `WORKLIFY` nếu có marker `WORKLIFY_CV_V1` + `cv-data.json`, ngược lại `EXTERNAL` với file `.json` nhúng đầu tiên) → `mapExternalCvJson.js` (dùng nguyên `data` của Worklify; JSON Resume, Reactive Resume và định dạng khác được đọc theo tên trường).
  - Cả hai luồng hiện `ImportNoticeBanner` (cảnh báo cố định tới khi đóng/lưu). Template render bằng `dangerouslySetInnerHTML`, nên dữ liệu từ file phải qua `shared/safeText.js` (`toSafeText` bỏ HTML + escape; `sanitizeDeep` dùng DOMPurify cho JSON dạng Worklify vì marker có thể giả).
- Mẫu CV: danh sách duy nhất ở `components/cv-builder/templates/registry.js` (`TEMPLATE_LIST`, `TEMPLATE_REGISTRY`), được trình tạo CV, `CvPrintPage`, trang chọn mẫu, modal nhập PDF và tab "Mẫu CV" dùng chung. Simple/Professional/Harvard là component viết tay; Modern/Minimal/Elegant tạo bằng `createStyledTemplate(config, style)` (dải màu đầu trang, kiểu tiêu đề mục, cột bên tô nền hoặc kẻ ngăn...). Thêm mẫu mới: tạo config + style như `ModernTemplate.jsx` rồi thêm 1 dòng vào registry. Tránh font Georgia (Windows tách rời dấu tiếng Việt).
- `src/components/common/*`: UI dùng chung (Button, Input, Modal, Table…); `components/layout/*`: layout theo vai trò; `components/cv-builder/*`: trình tạo CV (dnd-kit, react-grid-layout, TipTap).
- Đa ngôn ngữ (VI/EN): `src/i18n/index.js` + từ điển `src/i18n/en.json`. Chuỗi giao diện viết tiếng Việt và bọc `tx("...")` (biến: `tx("Xin chào, {{name}}", { name })`); key chính là câu tiếng Việt, thiếu bản dịch thì hiện tiếng Việt và cảnh báo `[i18n]` ở console khi dev. Thêm chuỗi mới nhớ thêm dòng vào `en.json` (test `i18n.test.js` kiểm tra biến khớp). Ngôn ngữ đọc một lần từ `localStorage['worklify.lang']`, đổi bằng `setLanguage` (tải lại trang); nút chuyển ở `components/common/LanguageSwitcher` (Navbar, DashboardShell, AuthLayout) và `components/shared/LanguageSettingsCard` (trang Cài đặt). Ngày giờ dùng `locale` từ `@/i18n`. **Không dịch giá trị được lưu/gửi đi** (trình độ kỹ năng, giới tính, bằng cấp...): giữ giá trị tiếng Việt, chỉ dịch lúc hiển thị (`<option value="Nữ">{tx("Nữ")}</option>`). Nội dung CV trong template và message từ backend không dịch.
- Form và state dùng `useState` của React (không có thư viện form/Redux); phiên đăng nhập đọc từ `localStorage.user`. Thông báo: react-hot-toast (nổi) và `components/common/Toast` (nội tuyến). Icon: lucide-react. Không thêm lại thư viện chỉ để dùng một chỗ: các gói không dùng (jspdf, xlsx, redux, zod...) đã được gỡ.
- `pages/candidate/CvPrintPage` được backend (Playwright) mở để xuất PDF, nên thay đổi trang này ảnh hưởng tới file CV export. Trang này tải lazy nên `PlaywrightCvPdfExportAdapter` chờ `window.__WORKLIFY_SET_CV_DATA__` xuất hiện rồi mới bơm dữ liệu.

## Lưu ý / bẫy đã biết

- Field `boolean isXxx` + Lombok: Jackson và MapStruct đều gọi property là `xxx` (getter `isXxx()`), trong khi frontend gửi `isXxx` và builder là `isXxx(...)`. `isCurrent` (Experience/Education/Project/Activity) đã được sửa bằng `@JsonProperty("isCurrent")` ở DTO và `@Mapping(target = "isCurrent", source = "current")` ở `CandidateEntityMapper`; field boolean mới nên tránh tiền tố `is`.
- npm 10 (đi kèm Node 22) báo lỗi `Cannot read properties of null (reading 'edgesOut')` khi thêm/đổi phiên bản gói cạnh Vite 7 + Vitest 4; dùng `npx npm@11 install <gói>` để cập nhật lockfile. `npm ci`/`npm install` từ lockfile có sẵn vẫn chạy bình thường bằng npm 10. `overrides` trong `package.json` ghim `postcss-selector-parser` bản đã vá (phụ thuộc của `@tailwindcss/typography`).
- Giới hạn upload là 10MB, phải đặt ở cả `spring.servlet.multipart` lẫn `server.tomcat.max-http-form-post-size`, nếu không Tomcat sẽ reset kết nối.
- Mật khẩu DB và JWT secret đang ghi thẳng trong file cấu hình (chấp nhận được cho môi trường đồ án, đừng đưa thêm secret thật vào repo).
- Comment và message trong code chủ yếu viết bằng tiếng Việt; giữ nguyên phong cách đó.
