import { DEFAULT_AVATAR_URL } from '../shared/defaultAvatar';
import { createStyledTemplate } from './createStyledTemplate';
import { STYLED_PLACEHOLDERS, STYLED_SECTION_ORDER, emptyStyledData } from './styledTemplateDefaults';

// Mẫu Thanh lịch: chữ có chân (Times New Roman), tên canh giữa với đường kẻ trang trí, thân 2 cột
// ngăn bằng đường kẻ mảnh, cột trái có ảnh tròn. Màu chính đỏ rượu vang.
export const ELEGANT_TEMPLATE_CONFIG = {
  id: 'elegant',
  sectionOrder: STYLED_SECTION_ORDER,
  defaultSettings: {
    template: 'elegant',
    font: 'Times New Roman', // Georgia trên Windows tách rời dấu tiếng Việt
    fontSize: 'medium',
    primaryColor: '#7F1D1D',
    accentColor: '#B45309',
    avatarShape: 'circle',
    avatarSize: 120,
  },
  defaultData: emptyStyledData(DEFAULT_AVATAR_URL, ['Điện thoại', 'Email', 'Địa chỉ', 'Website']),
  defaultLayout: {
    activeRows: [
      { id: 'row-1', ratio: '10-0', leftItems: ['personalInfo', 'contactInfo'], rightItems: [] },
      {
        id: 'row-2', ratio: '30-70',
        leftItems: ['avatar', 'skills', 'education', 'certifications', 'hobbies'],
        rightItems: ['objective', 'experience', 'projects', 'activities', 'awards'],
      },
    ],
    unusedItems: ['references', 'customSection'],
  },
  placeholders: STYLED_PLACEHOLDERS,
};

const ElegantTemplate = createStyledTemplate(ELEGANT_TEMPLATE_CONFIG, {
  fontFallback: 'serif',
  headerBand: false,
  headerAlign: 'center',
  headerRule: true,
  nameClass: 'text-[2.2em] font-normal tracking-[0.12em] uppercase',
  nameColor: 'primary',
  jobTitleClass: 'text-[1.05em] italic',
  contactLayout: 'inline',
  sectionTitle: 'ornament',
  sideColumn: 'divider',
  listLayouts: { skills: 'tags', hobbies: 'tags', experience: 'row' },
});

export default ElegantTemplate;
