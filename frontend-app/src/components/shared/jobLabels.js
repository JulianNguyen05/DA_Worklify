import { tx } from "@/i18n";

/**
 * Nhãn hình thức làm việc dùng chung cho mọi trang (trước đây chép ở 9 nơi với tên khác nhau:
 * "Thực tập" / "Thực tập sinh", "Từ xa" / "Làm từ xa" / "Làm việc từ xa").
 */
export const WORK_TYPE_LABEL = {
  FULL_TIME: tx("Toàn thời gian"),
  PART_TIME: tx("Bán thời gian"),
  INTERNSHIP: tx("Thực tập"),
  REMOTE: tx("Làm từ xa"),
};

export const workTypeLabel = (type) => WORK_TYPE_LABEL[type] || type || "";

/**
 * Lĩnh vực của tin tuyển dụng: danh sách cố định, phải khớp JobIndustry.VALUES ở backend.
 * Giá trị gửi/lưu giữ nguyên tiếng Việt; chỉ dịch lúc hiển thị bằng industryLabel.
 */
export const JOB_INDUSTRIES = [
  "Công nghệ thông tin",
  "Tài chính - Ngân hàng",
  "Kế toán - Kiểm toán",
  "Kinh doanh - Bán hàng",
  "Marketing - Truyền thông",
  "Thiết kế - Sáng tạo",
  "Nhân sự - Hành chính",
  "Sản xuất - Kỹ thuật",
  "Xây dựng - Bất động sản",
  "Logistics - Vận tải",
  "Y tế - Dược phẩm",
  "Giáo dục - Đào tạo",
  "Du lịch - Khách sạn",
  "Năng lượng",
  "Khác",
];

export const industryLabel = (value) => (value ? tx(value) : "");
