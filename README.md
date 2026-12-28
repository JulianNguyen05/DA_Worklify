<div align="center">

# 🚀 Worklify — Nền Tảng Tuyển Dụng Thông Minh

[![Demo Video](https://img.shields.io/badge/▶%20Xem%20Demo-YouTube-FF0000?style=for-the-badge&logo=youtube&logoColor=white)](https://youtu.be/B_SttBJRtP0)

---

<!-- TECH STACK BADGES -->

![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring_Boot-6DB33F?style=for-the-badge&logo=springboot&logoColor=white)
![Java](https://img.shields.io/badge/Java_21-ED8B00?style=for-the-badge&logo=openjdk&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-4479A1?style=for-the-badge&logo=mysql&logoColor=white)
![RabbitMQ](https://img.shields.io/badge/RabbitMQ-FF6600?style=for-the-badge&logo=rabbitmq&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)
![JWT](https://img.shields.io/badge/JWT-000000?style=for-the-badge&logo=jsonwebtokens&logoColor=white)
![DDD](https://img.shields.io/badge/DDD-Hexagonal-8A2BE2?style=for-the-badge&logo=archlinux&logoColor=white)

</div>

---

## 📖 Giới Thiệu Dự Án

**Worklify** là một nền tảng tuyển dụng thế hệ mới, được xây dựng với mục tiêu kết nối **ứng viên tài năng** và **nhà tuyển dụng uy tín** một cách hiệu quả và minh bạch nhất. Với giao diện hiện đại và luồng nghiệp vụ được thiết kế kỹ lưỡng, Worklify mang đến trải nghiệm tuyển dụng mượt mà cho cả ứng viên, nhà tuyển dụng lẫn quản trị viên hệ thống.

### ✨ Điểm Nổi Bật

- 🏛️ **Kiến Trúc Chuẩn Enterprise** — Backend được thiết kế theo mô hình **Domain-Driven Design (DDD)** kết hợp **Hexagonal Architecture (Ports & Adapters)**, đảm bảo tính bảo trì và mở rộng lâu dài.
- 🤖 **AI Hỗ Trợ Tuyển Dụng** — Dịch vụ AI riêng (Python/FastAPI) chấm điểm mức độ phù hợp CV – tin tuyển dụng, xếp hạng hồ sơ cho nhà tuyển dụng, đọc CV từ PDF/ảnh (OCR) và **trợ lý gợi ý sửa hồ sơ** chạy LLM ngay trên máy (Ollama, `qwen2.5:3b`).
- 📄 **Trình Tạo CV** — 6 mẫu CV, soạn trực quan, xuất PDF có nhúng dữ liệu để nhập lại; nhập CV từ file có sẵn.
- 💎 **Gói Dịch Vụ Pro / Premium** — Hạn mức theo gói cho cả ứng viên và nhà tuyển dụng, mua theo tháng, tự hết hạn (thanh toán hiện là mô phỏng).
- 🔐 **Bảo Mật Nhiều Lớp** — JWT, phân quyền theo vai trò `CANDIDATE` / `EMPLOYER` / `ADMIN` và theo chủ sở hữu dữ liệu, xác thực 2 lớp qua email, giới hạn số lần thử đăng nhập, thu hồi phiên khi đổi mật khẩu.
- 📊 **Quản Trị & Kiểm Duyệt** — Duyệt công ty và tin tuyển dụng kèm lý do, quản lý người dùng và gói, hậu kiểm danh mục kỹ năng, báo cáo & thống kê (so với kỳ trước, doanh thu, hiệu quả tuyển dụng), xuất CSV/PDF.
- 🌏 **Song Ngữ** — Giao diện Tiếng Việt / English.

---

## 📸 Giao Diện Hệ Thống

### 🌐 Khu Vực Công Khai & Xác Thực

<table>
  <tr>
    <td align="center" width="50%">
      <strong>🏠 Trang Chủ (Home Page)</strong><br/>
      <img src="demo_images/home_page.png" alt="Home Page" width="100%"/>
      <br/><sub>Giao diện chào đón với thanh tìm kiếm việc làm thông minh, danh sách công việc nổi bật và các công ty đối tác.</sub>
    </td>
    <td align="center" width="50%">
      <strong>💼 Danh Sách Việc Làm (Job List)</strong><br/>
      <img src="demo_images/job_list_page.png" alt="Job List Page" width="100%"/>
      <br/><sub>Trang tìm kiếm và lọc việc làm theo nhiều tiêu chí: ngành nghề, địa điểm, mức lương, loại hình công việc.</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <strong>📄 Chi Tiết Việc Làm (Job Detail)</strong><br/>
      <img src="demo_images/job_detail_page.png" alt="Job Detail Page" width="100%"/>
      <br/><sub>Thông tin đầy đủ về vị trí tuyển dụng: mô tả công việc, yêu cầu kỹ năng, mức lương, thông tin công ty và nút nộp hồ sơ.</sub>
    </td>
    <td align="center" width="50%">
      <strong>🏢 Danh Sách Công Ty (Company List)</strong><br/>
      <img src="demo_images/company_list_page.png" alt="Company List Page" width="100%"/>
      <br/><sub>Khám phá các doanh nghiệp đang tuyển dụng, xem thông tin tổng quan, quy mô và số lượng vị trí đang mở.</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <strong>🏬 Chi Tiết Công Ty (Company Detail)</strong><br/>
      <img src="demo_images/company_detail_page.png" alt="Company Detail Page" width="100%"/>
      <br/><sub>Hồ sơ doanh nghiệp chi tiết bao gồm mô tả, văn hóa công ty, hình ảnh và toàn bộ các việc làm đang tuyển.</sub>
    </td>
    <td align="center" width="50%">
      <strong>🔑 Đăng Nhập (Login)</strong><br/>
      <img src="demo_images/login.png" alt="Login Page" width="100%"/>
      <br/><sub>Giao diện đăng nhập bảo mật, hỗ trợ phân biệt vai trò người dùng và luồng quên mật khẩu.</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <strong>📝 Đăng Ký (Register)</strong><br/>
      <img src="demo_images/register.png" alt="Register Page" width="100%"/>
      <br/><sub>Đăng ký tài khoản mới với lựa chọn vai trò Ứng Viên hoặc Nhà Tuyển Dụng và xác thực dữ liệu đầu vào toàn diện.</sub>
    </td>
    <td align="center" width="50%">
      <strong>🔒 Quên Mật Khẩu (Forgot Password)</strong><br/>
      <img src="demo_images/forgot_password.png" alt="Forgot Password Page" width="100%"/>
      <br/><sub>Luồng khôi phục mật khẩu an toàn qua email với xác nhận OTP hoặc link đặt lại.</sub>
    </td>
  </tr>
</table>

---

### 👤 Không Gian Làm Việc — Ứng Viên (Candidate Workspace)

<table>
  <tr>
    <td align="center" width="50%">
      <strong>📊 Bảng Điều Khiển (Candidate Dashboard)</strong><br/>
      <img src="demo_images/candidate_dashboard.png" alt="Candidate Dashboard" width="100%"/>
      <br/><sub>Tổng quan cá nhân: số lượng hồ sơ đã nộp, trạng thái xử lý và các việc làm nổi bật đang tuyển dụng.</sub>
    </td>
    <td align="center" width="50%">
      <strong>📋 Xây Dựng CV (CV Builder)</strong><br/>
      <img src="demo_images/cv_builder_page.png" alt="CV Builder Page" width="100%"/>
      <br/><sub>Công cụ tải lên và quản lý CV định dạng PDF. Xem trước file trực tiếp trên trình duyệt trước khi lưu.</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <strong>📬 Hồ Sơ Đã Nộp (My Applications)</strong><br/>
      <img src="demo_images/my_applications_page.png" alt="My Applications Page" width="100%"/>
      <br/><sub>Theo dõi toàn bộ hồ sơ ứng tuyển với trạng thái thời gian thực: Đang xét duyệt, Đã xem, Phỏng vấn, Từ chối.</sub>
    <td align="center" width="50%">
      <strong>👤 Hồ Sơ Cá Nhân (Profile)</strong><br/>
      <img src="demo_images/candidate_profile_page.png" alt="Candidate Profile Page" width="100%"/>
      <br/><sub>Quản lý thông tin cá nhân, kinh nghiệm làm việc, học vấn, kỹ năng và mức lương kỳ vọng.</sub>
    </td>
  </tr>
</table>

---

### 🏢 Không Gian Làm Việc — Nhà Tuyển Dụng (Employer Workspace)

<table>
  <tr>
    <td align="center" width="50%">
      <strong>📊 Bảng Điều Khiển (Employer Dashboard)</strong><br/>
      <img src="demo_images/employer_dashboard.png" alt="Employer Dashboard" width="100%"/>
      <br/><sub>Tổng quan doanh nghiệp: số lượng tin đăng, hồ sơ nhận được, tỉ lệ phản hồi và biểu đồ hoạt động tuyển dụng.</sub>
    </td>
    <td align="center" width="50%">
      <strong>🏬 Hồ Sơ Công Ty (Company Profile)</strong><br/>
      <img src="demo_images/company_profile_page.png" alt="Company Profile Page" width="100%"/>
      <br/><sub>Chỉnh sửa thông tin doanh nghiệp: logo, mô tả, lĩnh vực, quy mô, địa chỉ và trang mạng xã hội.</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <strong>📋 Quản Lý Tin Tuyển Dụng (Job Management)</strong><br/>
      <img src="demo_images/job_management_page.png" alt="Job Management Page" width="100%"/>
      <br/><sub>Bảng tổng hợp tất cả tin tuyển dụng: lọc theo trạng thái (Đang mở/Đã đóng/Chờ duyệt), chỉnh sửa và xóa nhanh.</sub>
    </td>
    <td align="center" width="50%">
      <strong>✏️ Tạo / Chỉnh Sửa Tin (Job Create / Edit)</strong><br/>
      <img src="demo_images/job_create_page.png" alt="Job Create/Edit Page" width="100%"/>
      <br/><sub>Form soạn thảo tin tuyển dụng đầy đủ: tiêu đề, mô tả (rich text), yêu cầu kỹ năng, mức lương, hạn nộp hồ sơ.</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <strong>📬 Danh Sách Hồ Sơ (Application List)</strong><br/>
      <img src="demo_images/application_list_page.png" alt="Application List Page" width="100%"/>
      <br/><sub>Xem tất cả hồ sơ ứng tuyển cho từng vị trí, sắp xếp theo thời gian nộp, lọc theo trạng thái xử lý.</sub>
    </td>
    <td align="center" width="50%">
      <strong>🔍 Chi Tiết Hồ Sơ (Application Detail)</strong><br/>
      <img src="demo_images/application_detail_page.png" alt="Application Detail Page" width="100%"/>
      <br/><sub>Xem CV ứng viên (PDF viewer), thông tin cá nhân và cập nhật trạng thái xử lý hồ sơ.</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <strong>🔎 Tìm Kiếm Ứng Viên (Candidate Search)</strong><br/>
      <img src="demo_images/candidate_search_page.png" alt="Candidate Search Page" width="100%"/>
      <br/><sub>Chủ động tìm kiếm ứng viên theo kỹ năng, kinh nghiệm, địa điểm — không cần chờ ứng viên tự nộp.</sub>
    </td>
  </tr>
</table>

---

### 🛡️ Không Gian Làm Việc — Quản Trị Viên (Admin Workspace)

<table>
  <tr>
    <td align="center" width="50%">
      <strong>📊 Bảng Điều Khiển Admin (Admin Dashboard)</strong><br/>
      <img src="demo_images/admin_dashboard.png" alt="Admin Dashboard" width="100%"/>
      <br/><sub>Toàn cảnh hệ thống: tổng người dùng, tin tuyển dụng, hồ sơ nộp và các biểu đồ thống kê theo thời gian.</sub>
    </td>
    <td align="center" width="50%">
      <strong>👥 Quản Lý Người Dùng (User Management)</strong><br/>
      <img src="demo_images/user_management_page.png" alt="User Management Page" width="100%"/>
      <br/><sub>Xem, tìm kiếm và quản lý toàn bộ tài khoản (Ứng viên / Nhà tuyển dụng). Kích hoạt, vô hiệu hóa hoặc điều chỉnh quyền.</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <strong>✅ Kiểm Duyệt Tin Tuyển Dụng (Job Moderation)</strong><br/>
      <img src="demo_images/job_moderation_page.png" alt="Job Moderation Page" width="100%"/>
      <br/><sub>Xét duyệt các tin tuyển dụng chờ phê duyệt: đọc nội dung, phê duyệt hoặc từ chối với lý do cụ thể.</sub>
    </td>
    <td align="center" width="50%">
      <strong>🏢 Kiểm Duyệt Công Ty (Company Moderation)</strong><br/>
      <img src="demo_images/company_moderation_page.png" alt="Company Moderation Page" width="100%"/>
      <br/><sub>Xét duyệt hồ sơ doanh nghiệp mới đăng ký: kiểm tra thông tin pháp lý, logo và nội dung mô tả.</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <strong>🏷️ Quản Lý Danh Mục (Category Management)</strong><br/>
      <img src="demo_images/category_management_page.png" alt="Category Management Page" width="100%"/>
      <br/><sub>Thêm, sửa, xóa các danh mục ngành nghề và kỹ năng dùng chung trong toàn bộ hệ thống.</sub>
    </td>
  </tr>
</table>

---

## ⚙️ Tính Năng Chi Tiết

### 🌐 Khu Vực Công Khai & Xác Thực

| Trang | Mô tả chức năng |
|---|---|
| **Trang Chủ** | Ô tìm việc theo từ khóa và địa điểm, số việc làm đang mở và doanh nghiệp đang tuyển, nhóm ngành phổ biến, giới thiệu các tính năng AI cho ứng viên và nhà tuyển dụng, lời kêu gọi đăng ký. |
| **Danh Sách Việc Làm** | Tìm theo từ khóa (tiêu đề, mô tả, yêu cầu), lọc theo địa điểm, hình thức (toàn thời gian / bán thời gian / thực tập / từ xa) và khoảng lương (triệu VNĐ), phân trang ở server. Chỉ hiện tin đã duyệt, còn hạn, của công ty không bị khoá. |
| **Chi Tiết Việc Làm** | Thông tin vị trí và công ty. Ứng viên đã đăng nhập chọn một CV (tạo bằng trình tạo CV hoặc PDF tải lên) để ứng tuyển, lưu tin, xem **điểm phù hợp do AI chấm** và mở **trợ lý AI gợi ý sửa hồ sơ** cho đúng tin đó. |
| **Danh Sách Công Ty** | Tìm công ty theo tên, phân trang ở server, thích công ty. Chỉ hiện công ty đã được admin duyệt. |
| **Chi Tiết Công Ty** | Giới thiệu doanh nghiệp, website, số lượt thích và các tin đang mở. |
| **Bảng Giá** | So sánh gói Miễn phí / Pro / Premium cho ứng viên và nhà tuyển dụng; mua 1, 3 hoặc 12 tháng (giảm 0 / 10 / 20%). |
| **Thanh Toán** | Xác nhận đơn hàng và thanh toán (hiện là cổng thanh toán **mô phỏng**, chưa trừ tiền thật). |
| **Đăng Nhập / Đăng Ký** | Validation phía client và server, chọn vai trò ứng viên hoặc nhà tuyển dụng. Mật khẩu tối thiểu 8 ký tự, có chữ và số. Tài khoản bật **xác thực 2 lớp** nhập thêm mã 6 số gửi qua email. |
| **Lịch Phỏng Vấn** | Nhà tuyển dụng đặt ngày giờ, hình thức (trực tuyến, tại văn phòng, điện thoại) và địa điểm; ứng viên xác nhận hoặc xin đổi lịch; hệ thống nhắc cả hai bên trước 24 giờ. |
| **Chuông Thông Báo** | Ứng viên và nhà tuyển dụng thấy ngay trên thanh trên cùng: đơn đổi trạng thái, có hồ sơ mới, kết quả kiểm duyệt; đếm số chưa đọc, bấm để mở trang liên quan. |
| **Quên / Đặt Lại Mật Khẩu** | Link đặt lại gửi qua email, hiệu lực 30 phút, dùng một lần. Đổi hoặc đặt lại mật khẩu thì mọi phiên đăng nhập cũ bị đăng xuất. |

---

### 👤 Không Gian Làm Việc — Ứng Viên

| Trang | Mô tả chức năng |
|---|---|
| **Dashboard** | Số CV hiện có, số đơn đã nộp, số việc làm và công ty đang tuyển trên hệ thống, danh sách việc làm mới nhất và lối tắt tạo CV / tìm việc. |
| **Hồ Sơ (Profile)** | Thông tin cá nhân, ảnh đại diện, tóm tắt, kỹ năng, ngôn ngữ, kinh nghiệm, học vấn, dự án, chứng chỉ, hoạt động; kéo thả sắp xếp các khối. Kỹ năng chưa có trong danh mục được thêm ngay (admin hậu kiểm). |
| **Trình Tạo CV** | 6 mẫu (Simple, Professional, Harvard miễn phí; Modern, Minimal, Elegant cho gói trả phí), soạn trực quan và tự sinh **PDF có nhúng dữ liệu CV**. Nhập dữ liệu từ CV có sẵn: PDF/ảnh thường (đọc bằng OCR) hoặc PDF có JSON nhúng (Worklify, JSON Resume, Reactive Resume). |
| **Quản Lý CV** | Danh sách CV, đổi tên, xoá (bị chặn khi CV đang nằm trong đơn chưa có kết quả), tải lên CV PDF có sẵn để ứng tuyển. |
| **Việc Đã Lưu** | Các tin đã lưu để ứng tuyển sau. |
| **Đơn Ứng Tuyển** | Trạng thái từng đơn (Chờ xét → Đã xem → Phỏng vấn → Nhận / Từ chối) kèm **ghi chú của nhà tuyển dụng**; rút đơn khi còn chờ xét. Mỗi lần đổi trạng thái có email báo. |
| **Gói Của Tôi** | Gói hiện tại, ngày hết hạn (hết hạn tự về gói Miễn phí), hạn mức và mức đã dùng (số CV, lượt AI trong tháng) và lịch sử thanh toán. |
| **Cài Đặt** | Đổi mật khẩu, bật/tắt xác thực 2 lớp, chọn ngôn ngữ giao diện (Tiếng Việt / English). |

---

### 🏢 Không Gian Làm Việc — Nhà Tuyển Dụng

| Trang | Mô tả chức năng |
|---|---|
| **Dashboard** | Số tin đang mở, số đơn theo trạng thái trên toàn công ty và các đơn mới nhất. |
| **Nhập JD Có Sẵn** | Khi đăng tin: dán nội dung JD hoặc tải file Word (.docx), PDF, ảnh; hệ thống điền sẵn tiêu đề, mô tả, yêu cầu, lương, địa điểm, hạn nộp... để nhà tuyển dụng xem lại rồi gửi duyệt. |
| **Hồ Sơ Công Ty** | Logo, mô tả, website. Hồ sơ mới hoặc vừa sửa phải chờ admin duyệt; bị từ chối thì thấy lý do và gửi duyệt lại. Chỉ công ty đã duyệt mới đăng tin được. |
| **Quản Lý Tin** | Lọc theo trạng thái, sửa tin (sửa nội dung thì tin quay về chờ duyệt), đóng tin, **gia hạn** tin đã duyệt (kể cả đã quá hạn, tối đa 365 ngày, không phải duyệt lại), xem lý do bị từ chối. |
| **Đăng / Sửa Tin** | Soạn mô tả và yêu cầu bằng trình soạn thảo văn bản, nhập mức lương (khoảng số hoặc "thoả thuận"), địa điểm, hình thức và hạn nộp. Tin mới chờ admin duyệt. Số tin đang mở giới hạn theo gói. |
| **Danh Sách Hồ Sơ** | Hồ sơ của từng tin, lọc theo trạng thái, **AI chấm điểm và xếp hạng** mức độ phù hợp (gói Pro trở lên). |
| **Chi Tiết Hồ Sơ** | Xem CV (PDF), thông tin liên hệ, chuyển trạng thái theo quy trình kèm ghi chú gửi tới ứng viên. |
| **Tìm Ứng Viên** | Tìm ứng viên theo tên, tóm tắt và kỹ năng, mở CV của họ (gói Premium). |
| **Gói Của Tôi** | Gói hiện tại, hạn mức tin đang mở và lịch sử thanh toán. |
| **Cài Đặt** | Đổi mật khẩu, bật/tắt xác thực 2 lớp, chọn ngôn ngữ giao diện. |

---

### 🛡️ Không Gian Làm Việc — Quản Trị Viên

| Trang | Mô tả chức năng |
|---|---|
| **Dashboard** | Tổng số người dùng, công ty, tin, hồ sơ và biểu đồ hoạt động theo thời gian. |
| **Quản Lý Người Dùng** | Tìm theo email, họ tên ứng viên hoặc tên công ty, lọc theo vai trò, phân trang ở server. Khoá / mở khoá tài khoản (khoá nhà tuyển dụng thì công ty và tin của họ bị ẩn khỏi trang công khai), cấp hoặc thu hồi gói dịch vụ. |
| **Duyệt Tin Tuyển Dụng** | Duyệt hoặc từ chối tin đang chờ (từ chối bắt buộc có lý do); nhà tuyển dụng nhận email kết quả. |
| **Duyệt Công Ty** | Duyệt hoặc từ chối hồ sơ công ty kèm lý do và email thông báo. |
| **Danh Mục** | Sửa trực tiếp danh mục **Kỹ năng** và **Ngôn ngữ**, kèm số hồ sơ đang dùng; chỉ xoá được giá trị chưa ai dùng. |
| **Đề Xuất Danh Mục** | Hậu kiểm kỹ năng ứng viên tự thêm ("Giữ" hoặc "Gộp / Gỡ" sang kỹ năng có sẵn) và duyệt đề xuất thêm ngôn ngữ. |
| **Báo Cáo** | Mở ra có ngay số liệu 30 ngày gần nhất so với kỳ trước (tài khoản, tin, đơn, doanh thu), biểu đồ, hiệu quả tuyển dụng, doanh thu theo gói, công ty và lĩnh vực nhận nhiều đơn nhất. Danh sách chi tiết 4 loại theo khoảng ngày (tối đa 366 ngày): xem trước, xuất **CSV** (mở được bằng Excel) hoặc in ra PDF bằng trình duyệt. |

---

### 💎 Gói Dịch Vụ

Giá theo tháng (VNĐ); mua 3 tháng giảm 10%, 12 tháng giảm 20%. Hết hạn tự về gói Miễn phí. Giá và hạn mức định nghĩa duy nhất ở `PlanCatalog`.

| Ứng viên | Miễn phí | Pro (49.000đ) | Premium (99.000đ) |
|---|---|---|---|
| Số CV | 3 | 10 | Không giới hạn |
| Lượt trợ lý AI sửa hồ sơ / tháng | 3 | 30 | Không giới hạn |
| Mẫu CV cao cấp (Modern, Minimal, Elegant) | — | ✓ | ✓ |

| Nhà tuyển dụng | Miễn phí | Pro (499.000đ) | Premium (1.490.000đ) |
|---|---|---|---|
| Số tin đang mở | 2 | 10 | Không giới hạn |
| AI xếp hạng hồ sơ | — | ✓ | ✓ |
| Tìm kiếm ứng viên | — | — | ✓ |

---

### 🔒 Bảo Mật & Vận Hành

- **Phân quyền theo chủ sở hữu** — ngoài vai trò, mọi thao tác trên hồ sơ, công ty, tin, đơn và file CV đều kiểm tra người đăng nhập có quyền với đúng dữ liệu đó; có bộ test tích hợp cho các luật phân quyền.
- **Chống dò mật khẩu và lạm dụng** — giới hạn số request theo IP cho đăng nhập, mã 2 lớp, quên/đặt lại mật khẩu, đăng ký, thanh toán; sai mật khẩu 5 lần trong 15 phút thì tạm khoá đăng nhập cho email đó (trả `429`).
- **File CV không công khai** — CV và ảnh xem trước chỉ tải được qua API có kiểm tra quyền; ảnh tải lên được kiểm tra theo nội dung file, không tin đuôi file.
- **Email thông báo** gửi sau khi dữ liệu đã lưu, chạy nền nên không làm chậm thao tác.
- **Health check** `GET /api/v1/health` (kiểm tra kết nối MySQL), dùng làm healthcheck trong Docker.

---

## 🏛️ Kiến Trúc Hệ Thống

Worklify được xây dựng trên nền tảng kiến trúc **Domain-Driven Design (DDD)** kết hợp với **Hexagonal Architecture (Ports & Adapters)**, đảm bảo sự tách biệt rõ ràng giữa logic nghiệp vụ và chi tiết hạ tầng kỹ thuật.

```
┌─────────────────────────────────────────────────────────────────────┐
│                        CLIENT / EXTERNAL                            │
│              (React App, Postman, Other Services)                   │
└────────────────────────────┬────────────────────────────────────────┘
                             │  HTTP/REST
┌────────────────────────────▼────────────────────────────────────────┐
│                        📡  LAYER 4: API                             │
│    (REST Controllers, Global Exception Handler, OpenAPI/Swagger)    │
│    com.worklify.api.*                                               │
└────────────────────────────┬────────────────────────────────────────┘
                             │  Calls Use Cases (Ports)
┌────────────────────────────▼────────────────────────────────────────┐
│                   🧠  LAYER 3: APPLICATION                          │
│    (Use Cases / Services, DTOs, Mappers, Input/Output Ports)        │
│    com.worklify.application.*                                       │
└───────────────┬────────────────────────────────┬────────────────────┘
                │ Depends on Domain              │ Calls Output Ports
┌───────────────▼────────────────┐  ┌────────────▼────────────────────┐
│      🔷  LAYER 1: DOMAIN       │  │   ⚙️  LAYER 2: INFRASTRUCTURE   │
│  (Entities, Value Objects,     │  │  (JPA Adapters, Security, JWT,  │
│   Repository Ports/Interfaces, │  │   PDF, File Storage)            │
│   Domain Events, Business      │  │   com.worklify.infrastructure.* │
│   Rules)                       │  │                                 │
│  com.worklify.domain.*         │  │  [Implements Output Ports from  │
│                                │  │   Application Layer]            │
└────────────────────────────────┘  └─────────────────────────────────┘
```

### 🔷 Layer 1: Domain — Trái Tim Nghiệp Vụ

> **Package:** `com.worklify.domain`

Đây là tầng **không phụ thuộc vào bất kỳ framework nào**. Chứa toàn bộ logic nghiệp vụ cốt lõi:

- **Entities & Aggregates** — Đối tượng nghiệp vụ chính (`JobPosting`, `CandidateProfile`, `CompanyProfile`, `Application`, `Subscription`, `SystemLog`...) tự giữ các quy tắc của mình, ví dụ `JobPosting.isOpenForApplications`, `JobPosting.extendDeadline`, `ApplicationStatus.nextStatuses()`, `Subscription.effectiveTier(now)`.
- **Value Objects** — Kiểu dữ liệu bất biến có ý nghĩa nghiệp vụ: `EmailAddress`, `PhoneNumber`.
- **Repository Interfaces (Output Ports)** — Các interface như `JobPostingRepository`, `CandidateProfileRepository`... định nghĩa *cách muốn* truy cập dữ liệu, không quan tâm *cách thực hiện*. Tầng này không import Spring Data/JPA (phân trang dùng `DomainPageable` / `DomainPage`).

### 🧠 Layer 2: Application — Điều Phối Use Cases

> **Package:** `com.worklify.application`

Tầng này điều phối luồng xử lý nghiệp vụ và định nghĩa rõ ràng **Input Ports** (những gì hệ thống có thể làm) và gọi đến **Output Ports** (domain interfaces):

- **Application Services** — `JobService`, `AuthService`, `CandidateService`, `JobApplicationService`, `MatchingService`, `SubscriptionService`, `AdminService`... triển khai từng use case; hạn mức gói kiểm tra bằng `PlanGuard`.
- **DTOs (Data Transfer Objects)** — Truyền dữ liệu giữa API layer và application layer, tách biệt khỏi domain entity.
- **Port Interfaces** — Hợp đồng cho hạ tầng: `FileStoragePort`, `EmailSenderPort`, `NotificationEmailQueuePort`, `TokenProviderPort`, `CvParsingPort`, `CvJdScoringPort`, `CvAdvicePort`, `CvPdfExportPort`, `PaymentGatewayPort`, `AdminReportPort`.

### ⚙️ Layer 3: Infrastructure — Hiện Thực Hóa Kỹ Thuật

> **Package:** `com.worklify.infrastructure`

Tầng này **triển khai (implement)** tất cả các port được định nghĩa ở tầng Application và Domain:

- **Persistence Adapters** — Các class `*RepositoryAdapter` dùng Spring Data JPA để làm việc với MySQL; JPA Entity tách riêng khỏi Domain Entity, chuyển đổi bằng MapStruct.
- **Security** — `JwtService`, `JwtAuthenticationFilter`, `CustomUserDetailsService`, `RateLimitFilter` xử lý xác thực, phân quyền và giới hạn số request.
- **AI Client** — Gọi dịch vụ `backend-ml` (chấm điểm, đọc CV, trợ lý sửa hồ sơ) kèm khoá nội bộ `X-Internal-Api-Key`.
- **Mail / PDF / Payment** — Gửi email qua SMTP; Playwright render CV ra PDF và PDFBox nhúng/đọc dữ liệu CV; cổng thanh toán mô phỏng (`SimulatedPaymentGatewayAdapter`).
- **Messaging** — Email thông báo đi qua hàng đợi RabbitMQ, tự thử lại khi SMTP lỗi; broker tắt thì gửi thẳng.
- **File Storage** — `LocalFileStorageService` lưu logo, ảnh đại diện, CV vào thư mục local; file CV không phục vụ công khai.
- **Configuration** — `SecurityConfig`, `WebConfig`... cấu hình hạ tầng Spring Boot (CORS, endpoint public, executor gửi mail).

### 📡 Layer 4: API — Cổng Giao Tiếp

> **Package:** `com.worklify.api`

Tầng ngoài cùng, chịu trách nhiệm tiếp nhận yêu cầu HTTP và trả về phản hồi:

- **Controllers** — Tổ chức theo vai trò: `admin/`, `auth/`, `candidate/`, `employer/`, `job/`, `jobapplication/`, `file/`. Mỗi controller chỉ gọi đến Application Service (Input Port) tương ứng.
- **Global Exception Handler** — `GlobalExceptionHandler` (@RestControllerAdvice) xử lý tập trung tất cả các loại exception, đảm bảo API trả về cấu trúc lỗi nhất quán `ApiResponse<T>`.
- **OpenAPI / Swagger UI** — Tích hợp `springdoc-openapi` để tự động sinh tài liệu API tương tác.
- **Request Logging Filter** — `RequestLoggingFilter` ghi lại toàn bộ HTTP request/response để hỗ trợ debug và audit.

---

## 🚀 Hướng Dẫn Cài Đặt

### 📋 Yêu Cầu Môi Trường

| Công nghệ | Phiên bản |
|---|---|
| Java JDK | 21+ |
| Node.js | 20.19+ (khuyến nghị 22) |
| Docker Desktop & Docker Compose | Bắt buộc cho MySQL, Mailpit, RabbitMQ và dịch vụ AI |
| Python | 3.11 (chỉ khi chạy `backend-ml` ngoài Docker) |

Có hai cách chạy. **Cách 1** dùng khi phát triển: hạ tầng chạy trong Docker, backend và frontend chạy trên máy. **Cách 2** dựng toàn bộ hệ thống bằng một lệnh.

---

### Cách 1 — Hạ tầng Docker, backend và frontend chạy trên máy

**Bước 1 — Khởi động hạ tầng** (MySQL, phpMyAdmin, Mailpit, RabbitMQ, dịch vụ AI, Ollama):

```bash
cd backend-core
docker compose up -d
# Lần đầu: tải model LLM cho trợ lý gợi ý sửa CV (~1,9GB)
docker compose exec ollama ollama pull qwen2.5:3b
```

MySQL tự chạy `backend-core/init.sql` ở lần khởi tạo đầu tiên (tạo `worklify_db`, các bảng và dữ liệu mẫu).

**Bước 2 — Chạy Backend Core (Spring Boot):**

```bash
cd backend-core
./mvnw clean install -DskipTests
./mvnw spring-boot:run -pl api -Dspring-boot.run.profiles=dev
```

Profile `dev` đã cấu hình sẵn kết nối MySQL `localhost:3307`, SMTP Mailpit `localhost:1025`, RabbitMQ `localhost:5672` và dịch vụ AI `localhost:8000`, không cần sửa file cấu hình.

**Bước 3 — Chạy Frontend (React / Vite):**

```bash
cd frontend-app
npm install
npm run dev
```

`frontend-app/.env.development` đã đặt sẵn `VITE_API_BASE_URL=http://localhost:8080/api/v1`.

**Bước 4 (tuỳ chọn) — Tạo dữ liệu demo** (3 công ty, 7 tin, 8 ứng viên, 17 đơn, gói dịch vụ; kịch bản demo ở `DEMO.md`; tài khoản `@demo.worklify.test`, xem `backend-core/scripts/README.md`):

```bash
cd backend-core
node scripts/seed-demo-data.mjs
```

| Service | URL |
|---|---|
| 🌐 Frontend | `http://localhost:5173` |
| 📡 Backend Core API | `http://localhost:8080/api/v1` |
| 📚 Swagger UI | `http://localhost:8080/swagger-ui.html` |
| ❤️ Health check | `http://localhost:8080/api/v1/health` |
| 🤖 Dịch vụ AI (backend-ml) | `http://localhost:8000/docs` |
| 📬 Mailpit (xem email gửi đi: mã 2 lớp, đặt lại mật khẩu, thông báo) | `http://localhost:8025` |
| 🐇 RabbitMQ (hàng đợi email, đăng nhập `worklify` / `worklify_password`) | `http://localhost:15672` |
| 🗄️ phpMyAdmin | `http://localhost:8089` |

---

### Cách 2 — Toàn bộ hệ thống bằng Docker Compose

```bash
# Ở thư mục gốc của dự án
docker compose up --build -d
docker compose exec ollama ollama pull qwen2.5:3b   # lần đầu
```

Lưu ý:
- File này và `backend-core/docker-compose.yml` dùng chung tên container, chỉ chạy một trong hai.
- Image backend-core dựa trên Ubuntu và có sẵn Chromium để xuất CV ra PDF, nên build lần đầu lâu hơn và image nặng khoảng 2GB.
- Mọi cổng chỉ mở cho chính máy đang chạy (`127.0.0.1`), vì Mailpit chứa mã đăng nhập và link đặt lại mật khẩu, còn MySQL/phpMyAdmin/RabbitMQ dùng mật khẩu mẫu. Muốn truy cập từ máy khác thì sửa phần `ports` trong file compose.

---

### ⚙️ Biến Môi Trường Chính (Backend Core)

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `FRONTEND_BASE_URL` | `http://localhost:5173` | Địa chỉ frontend, dùng trong link email (đặt lại mật khẩu) |
| `CORS_ALLOWED_ORIGINS` | frontend + `http://127.0.0.1:5173` | Các origin được gọi API |
| `ML_BASE_URL` | `http://localhost:8000` | Địa chỉ dịch vụ AI |
| `DB_URL` / `DB_USERNAME` / `DB_PASSWORD` | MySQL local cổng 3307, `worklify` / `worklify_password` | Kết nối CSDL (Docker dùng `SPRING_DATASOURCE_*` trong compose) |
| `JWT_SECRET` | Chuỗi Base64 mặc định trong `application.yml` | Khoá ký JWT; profile `prod` không khởi động nếu còn giá trị mặc định hoặc ngắn hơn 32 byte (tạo bằng `openssl rand -base64 48`) |
| `INTERNAL_API_KEY` | `local-dev-only-change-me` | Khoá giữa backend-core và backend-ml; profile `prod` không khởi động nếu còn giá trị mặc định hoặc ngắn hơn 24 ký tự |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM` | Mailpit `localhost:1025` | SMTP gửi email |
| `NOTIFICATION_QUEUE_ENABLED` | `true` | `false`: không kết nối RabbitMQ, email thông báo gửi thẳng qua SMTP |
| `RABBITMQ_HOST`, `RABBITMQ_PORT`, `RABBITMQ_USERNAME`, `RABBITMQ_PASSWORD` | `localhost:5672`, `worklify` / `worklify_password` | Kết nối RabbitMQ |
| `NOTIFICATION_RETRY_DELAYS` | `10s,1m,5m` | Thời gian chờ trước mỗi lần gửi lại email thông báo |
| `RATE_LIMIT_ENABLED` | `true` | Tắt giới hạn số request theo IP (khi chạy thử tải) |
| `APP_TIMEZONE` | `Asia/Ho_Chi_Minh` | Múi giờ nghiệp vụ (hạn nộp, giờ hiển thị); DB luôn lưu UTC |
| `CV_PRINT_BASE_URL` | `http://localhost:5173/cv-print` | Trang frontend mà Playwright mở để xuất CV ra PDF |

Dịch vụ AI đổi model bằng `OLLAMA_MODEL` (mặc định `qwen2.5:3b`).

---

### 🐇 Hàng Đợi Email Thông Báo (RabbitMQ)

Email báo kết quả kiểm duyệt và trạng thái đơn được đẩy vào RabbitMQ sau khi lưu dữ liệu, rồi một consumer trong backend gửi qua SMTP. Mã đăng nhập 2 lớp và link đặt lại mật khẩu vẫn gửi trực tiếp.

| Hàng đợi (tab **Queues and Streams**) | Ý nghĩa |
|---|---|
| `worklify.notification-email` | Email chờ gửi, bình thường bằng 0 |
| `worklify.notification-email.retry-1` / `-2` / `-3` | Gửi lỗi, chờ 10 giây / 1 phút / 5 phút rồi tự gửi lại |
| `worklify.notification-email.dead` | Đã lỗi 4 lần hoặc message hỏng; mở hàng đợi → **Get messages** để xem, lý do ở header `x-worklify-last-error` |

Gửi lại email trong hàng đợi lỗi: bật plugin một lần (lệnh dưới), mở `worklify.notification-email.dead` → **Move messages** → nhập `worklify.notification-email`.

```bash
docker compose exec rabbitmq rabbitmq-plugins enable rabbitmq_shovel rabbitmq_shovel_management
```

RabbitMQ tắt thì backend vẫn chạy bình thường: email được gửi thẳng một lần, không có thử lại.

---

### 📈 Giám Sát (Prometheus + Grafana)

Không bật mặc định để máy nhẹ. Chạy thêm ở thư mục gốc (chỉ có trong compose gốc, cách 2):

```bash
docker compose --profile monitoring up -d
```

| Địa chỉ | Nội dung |
|---|---|
| `http://localhost:3000` | Dashboard Worklify trong Grafana: số request, tỷ lệ lỗi, thời gian phản hồi, API chậm nhất, hàng đợi email, bộ nhớ, kết nối MySQL. Xem không cần đăng nhập |
| `http://localhost:9090/alerts` | Cảnh báo: backend ngừng hoạt động, hơn 5% request lỗi 5xx, có email gửi lỗi hết số lần thử |

Mỗi phản hồi của backend có header `X-Request-Id`; tìm mã này trong log để xem đúng các dòng của request đó.

### 🧪 Chạy Test

```bash
cd backend-core && ./mvnw test      # JUnit 5 + Mockito: domain, service, phân quyền (MockMvc), xử lý lỗi
cd frontend-app && npm test         # Vitest
cd backend-ml && pytest             # hoặc chạy trong container python:3.11-slim
```

CI (`.github/workflows/ci.yml`) chạy cả ba bộ test và build frontend khi push lên `main` hoặc mở PR.

---

## 📁 Cấu Trúc Thư Mục

```
DA_Worklify/
├── 📁 backend-core/         # Spring Boot Multi-Module (DDD + Hexagonal)
│   ├── 📁 domain/           #   → Layer 1: Entity, Value Object, Repository Interface
│   ├── 📁 application/      #   → Layer 2: Use Cases, Services, DTOs, Ports
│   ├── 📁 infrastructure/   #   → Layer 3: JPA, Security, Mail, RabbitMQ, PDF, AI client, File Storage
│   ├── 📁 api/              #   → Layer 4: REST Controllers, Exception Handler
│   ├── 📁 scripts/          #   → Tạo / xoá dữ liệu demo
│   ├── 📄 init.sql          #   → Schema + dữ liệu mẫu
│   └── 📄 docker-compose.yml#   → Hạ tầng cho dev (MySQL, phpMyAdmin, Mailpit, RabbitMQ + backend-ml)
│
├── 📁 backend-ml/           # Python + FastAPI: chấm điểm CV–JD, đọc CV (OCR), trợ lý sửa CV (Ollama)
│
├── 📁 frontend-app/         # React + Vite + Tailwind CSS
│   └── 📁 src/
│       ├── 📁 pages/        #   → Các trang theo vai trò (public, auth, candidate, employer, admin)
│       ├── 📁 components/   #   → Common, Layout, Shared, CV builder
│       ├── 📁 features/     #   → Service layer gọi API theo tính năng
│       ├── 📁 i18n/         #   → Đa ngôn ngữ VI / EN
│       └── 📁 router/       #   → Định tuyến, tải lazy theo trang
│
└── 📄 docker-compose.yml    # Toàn bộ hệ thống
```

---

<div align="center">

**Built with by Julian Nguyen**

[![GitHub Stars](https://img.shields.io/github/stars/JulianNguyen05/DA_Worklify?style=social)](https://github.com/JulianNguyen05/DA_Worklify)
[![GitHub Forks](https://img.shields.io/github/forks/JulianNguyen05/DA_Worklify?style=social)](https://github.com/JulianNguyen05/DA_Worklify)

</div>
