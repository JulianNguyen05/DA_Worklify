// src/components/cv-builder/shared/sampleCvData.js
/**
 * Dữ liệu CV mẫu (người không có thật) để vẽ ảnh xem trước các mẫu CV ở trang chọn mẫu.
 * Cùng cấu trúc với cvData.data của CV Builder (xem mapProfileToCvData.js).
 */

import { DEFAULT_AVATAR_URL } from "./defaultAvatar";

export const SAMPLE_CV_DATA = {
  avatar: { url: DEFAULT_AVATAR_URL },
  personalInfo: { fullName: "Nguyễn Minh Anh", jobTitle: "Lập trình viên Backend" },
  contactInfo: [
    { label: "Ngày sinh", value: "12/05/2001" },
    { label: "Giới tính", value: "Nữ" },
    { label: "Số điện thoại", value: "0912 345 678" },
    { label: "Email", value: "minhanh@email.com" },
    { label: "Website", value: "github.com/minhanh" },
    { label: "Địa chỉ", value: "Cầu Giấy, Hà Nội" },
  ],
  objective:
    "Lập trình viên backend 2 năm kinh nghiệm với Java và Spring Boot, mong muốn phát triển các hệ thống ổn định, dễ mở rộng và học hỏi thêm về kiến trúc microservices.",
  experience: [
    {
      duration: "03/2023 - Hiện tại",
      company: "Công ty Phần mềm ABC",
      role: "Backend Developer",
      description:
        "- Xây dựng REST API cho hệ thống quản lý đơn hàng bằng Spring Boot\n- Tối ưu truy vấn MySQL, giảm thời gian phản hồi các trang báo cáo",
    },
    {
      duration: "06/2022 - 02/2023",
      company: "Công ty Công nghệ XYZ",
      role: "Thực tập sinh Java",
      description: "- Viết unit test với JUnit\n- Sửa lỗi và bảo trì các module quản lý kho",
    },
  ],
  education: [
    {
      duration: "2019 - 2023",
      school: "Đại học Bách khoa Hà Nội",
      major: "Kỹ thuật phần mềm",
      gpa: "3.4/4",
      description: "",
    },
  ],
  skills: [
    { name: "Java, Spring Boot", description: "Thành thạo" },
    { name: "MySQL, Redis", description: "Khá" },
    { name: "Docker, Git", description: "Khá" },
    { name: "Tiếng Anh", description: "TOEIC 750" },
  ],
  projects: [
    {
      duration: "2023",
      name: "Website bán sách",
      role: "Backend",
      description: "API giỏ hàng, thanh toán và quản lý đơn hàng. Công nghệ: Java, MySQL",
    },
  ],
  certifications: [{ date: "05/2023", name: "AWS Cloud Practitioner", issuer: "Amazon" }],
  awards: [{ date: "12/2022", title: "Sinh viên 5 tốt", issuer: "Đại học Bách khoa Hà Nội" }],
  activities: [
    {
      duration: "2020 - 2022",
      organization: "CLB Lập trình",
      role: "Thành viên ban chuyên môn",
      description: "Tổ chức các buổi chia sẻ về lập trình web",
    },
  ],
  hobbies: [{ name: "Đọc sách" }, { name: "Chạy bộ" }],
  references: [],
};
