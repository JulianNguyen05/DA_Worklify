// src/components/cv-builder/templates/registry.js
/**
 * DANH SÁCH MẪU CV DUY NHẤT của ứng dụng. Trình tạo CV, trang in PDF (/cv-print), trang chọn mẫu,
 * modal nhập PDF và tab "Mẫu CV" trong trình tạo đều đọc từ đây — thêm mẫu mới chỉ cần thêm 1 dòng.
 * id phải trùng config.defaultSettings.template (được lưu trong rawText của CV).
 */
import SimpleTemplate, { SIMPLE_TEMPLATE_CONFIG } from './SimpleTemplate';
import ProfessionalTemplate, { PROFESSIONAL_TEMPLATE_CONFIG } from './ProfessionalTemplate';
import HarvardTemplate, { HARVARD_TEMPLATE_CONFIG } from './HarvardTemplate';
import ModernTemplate, { MODERN_TEMPLATE_CONFIG } from './ModernTemplate';
import MinimalTemplate, { MINIMAL_TEMPLATE_CONFIG } from './MinimalTemplate';
import ElegantTemplate, { ELEGANT_TEMPLATE_CONFIG } from './ElegantTemplate';

export const TEMPLATE_LIST = [
  {
    id: 'simple', name: 'Mẫu Tiêu Chuẩn', category: 'Tiêu chuẩn',
    description: 'Thiết kế tối giản, chuyên nghiệp.',
    component: SimpleTemplate, config: SIMPLE_TEMPLATE_CONFIG,
  },
  {
    id: 'professional', name: 'Mẫu Chuyên Nghiệp', category: 'Chuyên nghiệp',
    description: 'Cột trái màu đậm, tinh tế cho môi trường doanh nghiệp.',
    component: ProfessionalTemplate, config: PROFESSIONAL_TEMPLATE_CONFIG,
  },
  {
    id: 'harvard', name: 'Mẫu Harvard', category: 'Harvard',
    description: 'Phong cách học thuật, thanh lịch và truyền thống.',
    component: HarvardTemplate, config: HARVARD_TEMPLATE_CONFIG,
  },
  {
    id: 'modern', name: 'Mẫu Hiện Đại', category: 'Hiện đại',
    description: 'Dải màu đầu trang, 2 cột, kỹ năng dạng thẻ. Hợp ngành công nghệ.',
    component: ModernTemplate, config: MODERN_TEMPLATE_CONFIG,
  },
  {
    id: 'minimal', name: 'Mẫu Tối Giản', category: 'Tối giản',
    description: '1 cột, nhiều khoảng trắng, dễ đọc với phần mềm lọc CV (ATS).',
    component: MinimalTemplate, config: MINIMAL_TEMPLATE_CONFIG,
  },
  {
    id: 'elegant', name: 'Mẫu Thanh Lịch', category: 'Thanh lịch',
    description: 'Chữ có chân, tên canh giữa, 2 cột ngăn bằng đường kẻ mảnh.',
    component: ElegantTemplate, config: ELEGANT_TEMPLATE_CONFIG,
  },
];

/** { simple: { component, config }, ... } — tra theo settings.template */
export const TEMPLATE_REGISTRY = Object.fromEntries(TEMPLATE_LIST.map((t) => [t.id, t]));

export const DEFAULT_TEMPLATE_ID = 'simple';

export const getTemplate = (id) => TEMPLATE_REGISTRY[id] || TEMPLATE_REGISTRY[DEFAULT_TEMPLATE_ID];
