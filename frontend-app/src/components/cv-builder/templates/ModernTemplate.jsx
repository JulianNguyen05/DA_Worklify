import { DEFAULT_AVATAR_URL } from '../shared/defaultAvatar';
import { createStyledTemplate } from './createStyledTemplate';
import { STYLED_PLACEHOLDERS, STYLED_SECTION_ORDER, emptyStyledData } from './styledTemplateDefaults';

// Mẫu Hiện đại: dải màu đầu trang (tên chữ trắng), thân 2 cột 30-70 với cột trái nền nhạt,
// tiêu đề mục có vạch màu bên trái, kỹ năng hiển thị dạng thẻ.
export const MODERN_TEMPLATE_CONFIG = {
  id: 'modern',
  sectionOrder: STYLED_SECTION_ORDER,
  defaultSettings: {
    template: 'modern',
    font: 'Roboto',
    fontSize: 'medium',
    primaryColor: '#0F766E',
    accentColor: '#14B8A6',
    avatarShape: 'circle',
    avatarSize: 110,
  },
  defaultData: emptyStyledData(DEFAULT_AVATAR_URL, ['Điện thoại', 'Email', 'Địa chỉ', 'Website']),
  defaultLayout: {
    activeRows: [
      { id: 'row-1', ratio: '10-0', leftItems: ['personalInfo', 'contactInfo'], rightItems: [] },
      {
        id: 'row-2', ratio: '30-70',
        leftItems: ['skills', 'education', 'certifications', 'hobbies'],
        rightItems: ['objective', 'experience', 'projects', 'activities', 'awards'],
      },
    ],
    unusedItems: ['avatar', 'references', 'customSection'],
  },
  placeholders: STYLED_PLACEHOLDERS,
};

const ModernTemplate = createStyledTemplate(MODERN_TEMPLATE_CONFIG, {
  fontFallback: 'sans-serif',
  headerBand: true,
  headerAlign: 'left',
  nameClass: 'text-[2.1em] font-extrabold tracking-tight',
  jobTitleClass: 'text-[1.1em] font-medium',
  contactLayout: 'inline',
  sectionTitle: 'bar',
  sideColumn: 'tint',
  listLayouts: { skills: 'tags', hobbies: 'tags', experience: 'timeline', projects: 'timeline' },
});

export default ModernTemplate;
