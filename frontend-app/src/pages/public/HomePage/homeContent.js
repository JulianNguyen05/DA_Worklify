import {
  Code2, FileText, GraduationCap, HeartPulse, Landmark, Megaphone, Palette, ShoppingBag, Target, Wand2, Wrench,
} from 'lucide-react';
import { industryLabel } from '@/components/shared/jobLabels';
import { tx } from '@/i18n';

// Nội dung dùng chung cho trang chủ của khách (GuestScenes) và của người đã đăng nhập.

// Ngành nghề: bấm vào sẽ lọc việc theo lĩnh vực của tin (job_postings.industry).
// industry là giá trị gửi API (khớp JobIndustry ở backend), giữ tiếng Việt; chỉ nhãn được dịch.
export const CATEGORIES = [
  { icon: Code2, industry: 'Công nghệ thông tin' },
  { icon: Megaphone, industry: 'Marketing - Truyền thông' },
  { icon: Palette, industry: 'Thiết kế - Sáng tạo' },
  { icon: Landmark, industry: 'Tài chính - Ngân hàng' },
  { icon: ShoppingBag, industry: 'Kinh doanh - Bán hàng' },
  { icon: Wrench, industry: 'Sản xuất - Kỹ thuật' },
  { icon: HeartPulse, industry: 'Y tế - Dược phẩm' },
  { icon: GraduationCap, industry: 'Giáo dục - Đào tạo' },
].map((c) => ({ ...c, label: industryLabel(c.industry) }));

export const AI_FEATURES = [
  { icon: Target, title: tx("Chấm điểm CV – JD"), desc: tx("So sánh nội dung, kỹ năng và kinh nghiệm để ra điểm phù hợp 0–100.") },
  { icon: Wand2, title: tx("Trợ lý sửa hồ sơ"), desc: tx("Gợi ý viết lại phần giới thiệu, kinh nghiệm, dự án sát với yêu cầu công việc.") },
  { icon: FileText, title: tx("Trình tạo CV"), desc: tx("Kéo thả khối nội dung, chọn mẫu và xuất PDF chuẩn A4.") },
];

export const EMPLOYER_POINTS = [
  tx("Đăng tin và quản lý trạng thái tuyển dụng tập trung"),
  tx("Xếp hạng hồ sơ ứng tuyển theo điểm phù hợp từ AI"),
  tx("Tìm kiếm ứng viên theo kỹ năng"),
  tx("Xem CV và hồ sơ chi tiết của ứng viên"),
];
