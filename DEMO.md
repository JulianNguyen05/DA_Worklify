# Kịch bản demo Worklify

Demo khoảng 15–20 phút, đi theo một câu chuyện tuyển dụng hoàn chỉnh: **ứng viên tìm việc → AI chấm điểm và gợi ý sửa
hồ sơ → ứng tuyển → nhà tuyển dụng xếp hạng bằng AI và xử lý đơn → admin kiểm duyệt và xem báo cáo → gói trả phí**.
Mọi dữ liệu dùng trong kịch bản do `backend-core/scripts/seed-demo-data.mjs` tạo sẵn, nội dung bằng tiếng Anh.

## 1. Chuẩn bị (trước giờ demo 10 phút)

1. Bật toàn bộ hệ thống (ở gốc repo): `docker compose up -d`, chờ `http://localhost:8080/api/v1/health` trả 200.
   Ollama đã có model (`docker compose exec ollama ollama list` thấy `qwen2.5:3b`).
2. Nạp lại dữ liệu demo (xoá dữ liệu demo cũ, không đụng tài khoản thật):
   ```powershell
   cd backend-core
   node scripts/seed-demo-data.mjs --reset
   ```
   Script in ra id của tin dùng để demo trực tiếp (Senior Java Developer). Script cũng nạp sẵn mô hình chấm điểm và LLM
   vào bộ nhớ (giữ 60 phút), nên chạy seed trong vòng 1 giờ trước demo.
3. Mở Mailpit `http://localhost:8025`, bấm **Delete all** để hộp thư sạch (seed đã gửi email đổi trạng thái đơn).
4. Mở sẵn 3 cửa sổ trình duyệt riêng (hoặc 1 thường + 2 ẩn danh) để không phải đăng xuất qua lại:
   ứng viên, nhà tuyển dụng, admin. Tab thứ 4 là Mailpit.
5. (Tuỳ chọn) Nếu dùng mô hình chấm điểm fine-tune: `backend-ml/models/cv-jd-scorer/` có model và
   `http://localhost:8000/health` báo `local:cv-jd-scorer`.

## 2. Tài khoản

Mật khẩu chung: **`Demo@123456`**

| Vai trò | Email | Dùng ở cảnh |
|---|---|---|
| Ứng viên (gói Pro) | `minh.nguyen@demo.worklify.test` | Nhân vật chính: Backend Java 3 năm |
| Ứng viên (Free, hết lượt AI) | `lan.tran@demo.worklify.test` | Cảnh gói trả phí |
| Ứng viên (Premium) | `thao.pham@demo.worklify.test` | Mẫu CV cao cấp |
| Nhà tuyển dụng (Pro) | `hr.finnova@demo.worklify.test` | Xếp hạng AI, xử lý đơn |
| Nhà tuyển dụng (Free) | `talent.dataviet@demo.worklify.test` | Bị khoá AI xếp hạng, vượt hạn mức tin |
| Nhà tuyển dụng (Premium) | `tuyendung.saomai@demo.worklify.test` | Tìm kiếm ứng viên |
| Admin | `admin@demo.worklify.test` | Kiểm duyệt, báo cáo |

## 3. Kịch bản

### Cảnh 1 — Khách vãng lai (2 phút)

| Thao tác | Điểm cần nói |
|---|---|
| Trang chủ `/` | Số liệu thật lấy từ DB (số tin, công ty), tin mới nhất. |
| Bấm ô ngành **Công nghệ thông tin** ở trang chủ | Lọc theo lĩnh vực của tin (danh sách cố định), không đoán theo từ khoá. |
| **Việc làm** → lọc *Hồ Chí Minh*, lương từ 20 triệu | Tìm kiếm và lọc chạy ở server, có phân trang. |
| Mở **FinNova Technology JSC** | Trang công ty: huy hiệu đã xác minh, 4 lượt thích, danh sách tin đang tuyển. |
| Bấm **Thích** khi chưa đăng nhập | Chuyển sang trang đăng nhập, đăng nhập xong quay lại đúng trang. |
| Đổi giao diện **Tối** và ngôn ngữ **EN** ở thanh trên | Hỗ trợ sáng/tối và song ngữ; đổi lại *Tiếng Việt* trước khi qua cảnh sau. |

### Cảnh 2 — Ứng viên Minh: AI chấm điểm và gợi ý sửa hồ sơ (5 phút)

Đăng nhập `minh.nguyen@…`.

| Thao tác | Điểm cần nói |
|---|---|
| **Hồ sơ** `/candidate/profile` | Hồ sơ đầy đủ; bấm **Chỉnh sửa** để sửa trực tiếp, kéo thả và thu gọn các mục. |
| Mở tin **Senior Java Developer (Microservices)** (id do seed in ra) → **Xem mức độ phù hợp** | Điểm khoảng **51/100**: ngữ nghĩa 45%, kỹ năng 40%, kinh nghiệm 15%. Chỉ ra kỹ năng còn thiếu: Microservices, PostgreSQL, Kubernetes… |
| So sánh: mở tin **Backend Developer (Java Spring Boot)** | Cùng ứng viên được khoảng **79** điểm vì đúng chuyên môn → mô hình phân biệt được mức độ hợp. |
| Quay lại tin Senior → **Xem nên học gì để hợp việc này** (mở **Bản đồ kỹ năng** `/candidate/skill-map`) | Lộ trình tới tin Senior: 5 kỹ năng, kỹ năng nhiều tin khác cũng cần học trước, điểm từ 51 lên khoảng 71. Hệ thống nói thẳng là học đủ vẫn chưa tới 75. |
| Ở mục **Nên học gì tiếp**, bấm **Thử** Kubernetes | Việc phù hợp cao từ 6 lên 7 trong 100 tin mới nhất đang mở, điểm mọi tin đổi ngay. Chỉ là thử, hồ sơ không bị sửa; số liệu tính trên tin của Worklify, không phải cả thị trường. |
| Quay lại tin Senior → **Nhờ AI gợi ý sửa hồ sơ** | LLM chạy trên máy (Ollama, qwen2.5:3b), dữ liệu không ra ngoài. Mất 25–60 giây: trong lúc chờ giải thích quy trình *đánh giá → đề xuất → tự sửa phần bịa → kiểm chứng lại điểm*. |
| Bấm **Áp dụng** một gợi ý → xem lại điểm | Gợi ý được ghi vào hồ sơ, điểm phù hợp tăng. Agent không bịa kỹ năng ứng viên không có. |
| **Ứng tuyển** tin Senior, chọn CV có sẵn | Đơn mới ở trạng thái *Chờ phản hồi*. |
| **Đơn ứng tuyển** `/candidate/applications` | Đơn ở nhiều trạng thái kèm lời nhắn của nhà tuyển dụng: DevOps *Phỏng vấn* (có lịch, chờ Minh xác nhận), Data Analyst *Từ chối* (có lý do), Backend *Chờ phản hồi*. |
| (Tuỳ chọn) **CV của tôi** → tạo CV từ mẫu, tải PDF | CV xuất PDF bằng Chromium, có nhúng dữ liệu để nhập lại được. |

### Cảnh 3 — Nhà tuyển dụng FinNova: xếp hạng AI và xử lý đơn (4 phút)

Đăng nhập `hr.finnova@…`.

| Thao tác | Điểm cần nói |
|---|---|
| **Tổng quan** `/employer/dashboard` | Số tin, số đơn theo trạng thái, đơn mới nhất. |
| **Hồ sơ ứng tuyển** → tin **Backend Developer** → **Xếp hạng bằng AI** | 6 ứng viên được xếp từ rất hợp (Minh ~75) tới không hợp (kế toán, DevOps). Giúp NTD lọc hồ sơ nhanh. |
| Mở đơn của **Minh Nguyen** → xem CV PDF | File CV chỉ người có quyền mới mở được (không có link công khai). |
| Đổi trạng thái → **Đã xem** → **Mời phỏng vấn**, chọn ngày giờ và hình thức → **Gửi lịch phỏng vấn** | Quy trình trạng thái chặt (không nhảy cóc). Lịch có giờ, địa điểm hoặc link rõ ràng thay vì gõ vào lời nhắn. |
| Tab **Mailpit** | Email mời phỏng vấn đến ngay, có đủ thời gian, địa điểm, lời nhắn. |
| Cửa sổ ứng viên Minh → tải lại **Đơn ứng tuyển** | Thấy lịch phỏng vấn, bấm **Xác nhận tham gia** hoặc **Xin đổi lịch**; chuông của NTD báo lại trong 30 giây. Hệ thống tự nhắc cả hai bên trước 24 giờ. |
| **Đăng tin mới** `/employer/jobs/create` → điền nhanh, chọn hạn +30 ngày → **Đăng tin** | Có xem trước, kiểm tra đủ trường; có thể bấm **Nhập từ JD có sẵn** rồi dán một JD để form tự điền; tin mới ở trạng thái *Chờ duyệt*. Dùng ở cảnh 4. |

### Cảnh 4 — Admin: kiểm duyệt và báo cáo (3 phút)

Đăng nhập `admin@demo.worklify.test`.

| Thao tác | Điểm cần nói |
|---|---|
| **Bảng điều khiển** `/admin/dashboard` | Biểu đồ tin và đơn 7 ngày gần nhất, phân bố trạng thái tin. |
| **Kiểm duyệt › Tin tuyển dụng** → duyệt tin vừa đăng ở cảnh 3 | Từ chối thì bắt buộc nhập lý do; NTD nhận email. Duyệt tin *QA/Tester* thì trong khoảng 1 phút AI chấm tin với mọi hồ sơ và báo chuông cho ứng viên hợp (đăng nhập `long.hoang@…` để xem chuông và thẻ **Việc mới hợp với bạn** ở trang tổng quan; email gộp tới sau khoảng 10 phút, chỉ gửi từ 8 đến 21 giờ). Có sẵn 1 tin lừa đảo (*ONLINE COLLABORATOR - EARN 50 MILLION VND/MONTH*) đã bị từ chối làm ví dụ. |
| **Kiểm duyệt › Doanh nghiệp** | 2 công ty chờ duyệt (Xanh Viet, EduStar); công ty chưa duyệt không đăng tin được. |
| **Kiểm duyệt › Kỹ năng & ngôn ngữ** | Hậu kiểm: ứng viên tự thêm kỹ năng mới (Golang, Next.js, NestJS), admin *Giữ* hoặc *Gộp / Gỡ*. |
| **Tài khoản** → tìm `spam` | Tài khoản bị khoá; khoá NTD thì công ty và tin của họ biến khỏi trang công khai. Cột *Gói* để cấp/thu hồi gói. |
| **Báo cáo & thống kê** `/admin/reports` → bấm ô *Doanh thu*, đổi *7 ngày* / *30 ngày* → cuộn xuống **Tải CSV (Excel)** | Mở ra có số liệu ngay, so với kỳ trước; hiệu quả tuyển dụng, doanh thu theo gói, công ty và lĩnh vực nhận nhiều đơn nhất. CSV mở được bằng Excel (có dấu tiếng Việt), hoặc in PDF. |

### Cảnh 5 — Gói trả phí (2 phút)

| Thao tác | Điểm cần nói |
|---|---|
| Đăng nhập `talent.dataviet@…` (gói Free) → **Hồ sơ ứng tuyển** → tin Data Analyst → **Xếp hạng bằng AI** | Hiện thông báo cần gói Pro kèm nút **Xem bảng giá** (HTTP 402 từ backend). |
| **Xem bảng giá** → chọn *1 tháng* → **Nâng cấp** ở gói Pro → **Thanh toán** | Cổng thanh toán giả lập; giá lấy từ server, không tin client. Thanh toán xong quay lại chấm điểm được ngay. |
| (Tuỳ chọn) Đăng nhập `lan.tran@…` → tin bất kỳ → **Nhờ AI gợi ý** | Đã dùng hết 3 lượt AI miễn phí của tháng → yêu cầu nâng cấp. |

### Cảnh phụ (nếu còn thời gian)

- **Hàng đợi email (RabbitMQ)**: mở `http://localhost:15672` (`worklify` / `worklify_password`) → **Queues and Streams**.
  Chạy `docker compose stop mailpit`, đổi trạng thái một đơn: thao tác vẫn thành công, email nằm ở hàng đợi `retry-1`.
  Chạy `docker compose start mailpit`: email tự tới Mailpit sau ít phút, không mất.
- **Xác thực 2 lớp**: `tuyendung.saomai@…` → **Cài đặt** → bật xác thực 2 lớp → đăng xuất, đăng nhập lại → lấy mã 6 số
  trong Mailpit. Nhớ tắt lại sau demo.
- **Tìm kiếm ứng viên** (gói Premium): `tuyendung.saomai@…` → **Tìm ứng viên** (lọc theo kỹ năng, xem hồ sơ).
- **Rút đơn và nộp lại**: ứng viên rút đơn đang *Chờ phản hồi* ở **Đơn ứng tuyển** (đơn còn hiện, nhãn *Đã rút*; NTD không thấy
  nữa) → mở lại tin → **Ứng tuyển lại** (mỗi tin tối đa 3 lần).
- **Mở lại tin**: NTD → **Quản lý tin** → *Đóng tin* → **Mở lại** chọn hạn nộp mới; tin từng được duyệt hiện lại ngay.
- **Nhập CV từ file**: **CV của tôi** → tạo CV mới → **Nhập từ CV có sẵn** → chọn một file PDF/ảnh CV, OCR điền sẵn form.

## 4. Sự cố thường gặp

| Hiện tượng | Cách xử lý nhanh |
|---|---|
| Gợi ý AI quay lâu hơn 1 phút hoặc báo lỗi 503 | Ollama chưa nạp model hoặc máy yếu. Chuyển sang nói về luồng và cho xem lại sau; lần gọi thứ hai nhanh hơn. Kiểm tra `docker logs worklify-ml`. |
| Chấm điểm báo lỗi 503 | backend-ml tắt: `docker compose up -d backend-ml`. |
| Đăng nhập báo 429 | Đã đăng nhập sai nhiều lần; chờ vài phút hoặc khởi động lại backend-core. |
| Dữ liệu đã bị thay đổi do tập dượt | Chạy lại `node scripts/seed-demo-data.mjs --reset` (khoảng 40 giây). |
| Mở CV báo 404 | Frontend container chưa chạy nên backend không xuất được PDF; bật `frontend-app` rồi chạy lại seed. |
