import { DEFAULT_AVATAR_URL } from '../shared/defaultAvatar';
import { createStyledTemplate } from './createStyledTemplate';
import { STYLED_PLACEHOLDERS, STYLED_SECTION_ORDER, emptyStyledData } from './styledTemplateDefaults';

// Mẫu Tối giản: 1 cột, nhiều khoảng trắng, chữ đen xám, tiêu đề mục nhỏ giãn cách,
// danh thiếp trên 1 dòng. Hợp với ATS (phần mềm lọc CV) vì bố cục đơn giản, dễ đọc máy.
export const MINIMAL_TEMPLATE_CONFIG = {
  id: 'minimal',
  sectionOrder: STYLED_SECTION_ORDER,
  defaultSettings: {
    template: 'minimal',
    font: 'Arial',
    fontSize: 'medium',
    primaryColor: '#1F2937',
    accentColor: '#9CA3AF',
    avatarShape: 'square',
    avatarSize: 100,
  },
  defaultData: emptyStyledData(DEFAULT_AVATAR_URL, ['Email', 'Điện thoại', 'Địa chỉ', 'LinkedIn']),
  defaultLayout: {
    activeRows: [
      { id: 'row-1', ratio: '10-0', leftItems: ['personalInfo', 'contactInfo'], rightItems: [] },
      {
        id: 'row-2', ratio: '10-0',
        leftItems: ['objective', 'experience', 'education', 'projects', 'skills', 'certifications', 'awards', 'activities'],
        rightItems: [],
      },
    ],
    unusedItems: ['avatar', 'hobbies', 'references', 'customSection'],
  },
  placeholders: STYLED_PLACEHOLDERS,
};

const MinimalTemplate = createStyledTemplate(MINIMAL_TEMPLATE_CONFIG, {
  fontFallback: 'sans-serif',
  headerBand: false,
  headerAlign: 'left',
  nameClass: 'text-[2.3em] font-light tracking-tight',
  jobTitleClass: 'text-[1.05em] uppercase tracking-[0.18em]',
  contactLayout: 'inline',
  sectionTitle: 'caps',
  sideColumn: null,
  listLayouts: { skills: 'row' },
});

export default MinimalTemplate;
