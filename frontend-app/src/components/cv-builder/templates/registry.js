// src/components/cv-builder/templates/registry.js
/**
 * DANH SÁCH MẪU CV DUY NHẤT của ứng dụng. Trình tạo CV, trang in PDF (/cv-print), trang chọn mẫu,
 * modal nhập PDF và tab "Mẫu CV" trong trình tạo đều đọc từ đây — thêm mẫu mới chỉ cần thêm 1 dòng.
 * id phải trùng config.defaultSettings.template (được lưu trong rawText của CV).
 * premium: true = chỉ gói Pro/Premium dùng được (backend kiểm tra lại ở CandidateServiceImpl.PREMIUM_TEMPLATE_IDS).
 */
import SimpleTemplate, { SIMPLE_TEMPLATE_CONFIG } from './SimpleTemplate';
import ProfessionalTemplate, { PROFESSIONAL_TEMPLATE_CONFIG } from './ProfessionalTemplate';
import HarvardTemplate, { HARVARD_TEMPLATE_CONFIG } from './HarvardTemplate';
import ModernTemplate, { MODERN_TEMPLATE_CONFIG } from './ModernTemplate';
import MinimalTemplate, { MINIMAL_TEMPLATE_CONFIG } from './MinimalTemplate';
import ElegantTemplate, { ELEGANT_TEMPLATE_CONFIG } from './ElegantTemplate';
import { tx } from "@/i18n";

export const TEMPLATE_LIST = [
  {
    id: 'simple', name: tx("Mẫu Tiêu Chuẩn"), category: tx("Tiêu chuẩn"),
    description: tx("Thiết kế tối giản, chuyên nghiệp."),
    component: SimpleTemplate, config: SIMPLE_TEMPLATE_CONFIG,
  },
  {
    id: 'professional', name: tx("Mẫu Chuyên Nghiệp"), category: tx("Chuyên nghiệp"),
    description: tx("Cột trái màu đậm, tinh tế cho môi trường doanh nghiệp."),
    component: ProfessionalTemplate, config: PROFESSIONAL_TEMPLATE_CONFIG,
  },
  {
    id: 'harvard', name: tx("Mẫu Harvard"), category: 'Harvard',
    description: tx("Phong cách học thuật, thanh lịch và truyền thống."),
    component: HarvardTemplate, config: HARVARD_TEMPLATE_CONFIG,
  },
  {
    id: 'modern', premium: true, name: tx("Mẫu Hiện Đại"), category: tx("Hiện đại"),
    description: tx("Dải màu đầu trang, 2 cột, kỹ năng dạng thẻ. Hợp ngành công nghệ."),
    component: ModernTemplate, config: MODERN_TEMPLATE_CONFIG,
  },
  {
    id: 'minimal', premium: true, name: tx("Mẫu Tối Giản"), category: tx("Tối giản"),
    description: tx("1 cột, nhiều khoảng trắng, dễ đọc với phần mềm lọc CV (ATS)."),
    component: MinimalTemplate, config: MINIMAL_TEMPLATE_CONFIG,
  },
  {
    id: 'elegant', premium: true, name: tx("Mẫu Thanh Lịch"), category: tx("Thanh lịch"),
    description: tx("Chữ có chân, tên canh giữa, 2 cột ngăn bằng đường kẻ mảnh."),
    component: ElegantTemplate, config: ELEGANT_TEMPLATE_CONFIG,
  },
];

/** { simple: { component, config }, ... } — tra theo settings.template */
export const TEMPLATE_REGISTRY = Object.fromEntries(TEMPLATE_LIST.map((t) => [t.id, t]));

export const DEFAULT_TEMPLATE_ID = 'simple';

export const getTemplate = (id) => TEMPLATE_REGISTRY[id] || TEMPLATE_REGISTRY[DEFAULT_TEMPLATE_ID];
