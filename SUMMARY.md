# Worklify: project summary

[English](#english) · [Tiếng Việt](#tiếng-việt) · [Full README](README.md)

## English

**Worklify** is a recruitment platform for three roles. Candidates build a CV, see how well they match a job and apply. Employers post jobs, rank applicants with AI and schedule interviews. Administrators moderate companies and jobs and follow the statistics.

**What makes it different**
- **Match score with reasons:** 45% content similarity, 40% skills, 15% experience, plus the list of missing skills.
- **Skill map:** shows which skill to learn next, based on how each one would change the candidate's score on the jobs open on Worklify.
- **AI that stays on your machine:** a fine-tuned multilingual model for scoring, `qwen2.5:3b` through Ollama for advice and chat, and Tesseract for scanned files. No outside AI service is called.
- **Less typing:** CVs can be imported from a PDF or photo, and job descriptions from text, Word, PDF or an image.
- **The full process in one place:** moderation, applications, interview calendar, reminders, notifications, plans and reports.

**Technology**

| Part | Stack |
|---|---|
| Frontend | React 18, Vite 7, Tailwind CSS 4 |
| Backend | Java 21, Spring Boot 3.5, DDD with hexagonal architecture |
| AI service | Python 3.11, FastAPI, Ollama, Tesseract |
| Infrastructure | MySQL 8, RabbitMQ, Docker Compose, Prometheus, Grafana, GitHub Actions |

**Limits:** payments are simulated, the system has only been run locally, and AI scores are for reference only.

**Run it:** follow the [Quick start](README.md#quick-start).

## Tiếng Việt

**Worklify** là nền tảng tuyển dụng cho ba vai trò. Ứng viên tạo CV, xem mình hợp với tin tuyển dụng tới đâu rồi ứng tuyển. Nhà tuyển dụng đăng tin, xếp hạng hồ sơ bằng AI và đặt lịch phỏng vấn. Quản trị viên kiểm duyệt công ty, tin tuyển dụng và theo dõi số liệu.

**Điểm khác biệt**
- **Chấm điểm có giải thích:** 45% nội dung tương đồng, 40% kỹ năng, 15% kinh nghiệm, kèm danh sách kỹ năng còn thiếu.
- **Bản đồ kỹ năng:** chỉ ra kỹ năng nên học tiếp, dựa trên việc mỗi kỹ năng làm điểm của ứng viên với các tin đang mở trên Worklify thay đổi ra sao.
- **AI chạy ngay trên máy:** mô hình đa ngôn ngữ đã huấn luyện thêm để chấm điểm, `qwen2.5:3b` qua Ollama để gợi ý và trò chuyện, Tesseract để đọc file scan. Không gọi dịch vụ AI bên ngoài.
- **Đỡ phải gõ:** nhập CV từ PDF hoặc ảnh, nhập mô tả công việc từ chữ, Word, PDF hoặc ảnh.
- **Đủ quy trình ở một chỗ:** kiểm duyệt, ứng tuyển, lịch phỏng vấn, nhắc lịch, thông báo, gói dịch vụ và báo cáo.

**Công nghệ**

| Phần | Công nghệ |
|---|---|
| Giao diện | React 18, Vite 7, Tailwind CSS 4 |
| Backend | Java 21, Spring Boot 3.5, DDD kết hợp kiến trúc lục giác |
| Dịch vụ AI | Python 3.11, FastAPI, Ollama, Tesseract |
| Hạ tầng | MySQL 8, RabbitMQ, Docker Compose, Prometheus, Grafana, GitHub Actions |

**Giới hạn:** thanh toán là giả lập, hệ thống mới chỉ chạy trên máy cá nhân, điểm AI chỉ để tham khảo.

**Cách chạy:** làm theo mục [Quick start](README.md#quick-start) trong README.
