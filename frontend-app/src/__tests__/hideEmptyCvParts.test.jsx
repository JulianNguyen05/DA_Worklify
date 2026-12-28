// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { TEMPLATE_REGISTRY } from '@/components/cv-builder/templates/registry';
import { hideEmptyCvParts } from '@/components/cv-builder/shared/hideEmptyCvParts';

const cvData = (template) => ({
  settings: { template, font: 'Roboto', fontSize: 'medium', primaryColor: '#7C2D12', accentColor: '#F2C185' },
  layout: {
    activeRows: [{
      id: 'r1', ratio: '30-70',
      leftItems: ['personalInfo', 'contactInfo', 'skills'],
      rightItems: ['experience', 'awards', 'hobbies', 'customSection_1'],
    }],
    unusedItems: [],
  },
  data: {
    personalInfo: { fullName: 'Minh Nguyen', jobTitle: '' },
    contactInfo: [
      { label: 'Email', value: 'minh@example.test' },
      { label: 'Địa chỉ', value: 'Hà Nội' },
      { label: 'Website', value: '' },
    ],
    skills: [{ name: 'Java', level: '', description: '' }],
    experience: [
      { company: 'Alpha', position: 'Developer', startDate: '', endDate: '', description: '' },
      { company: '', position: '', startDate: '', endDate: '', description: '' },
    ],
    awards: [],
    hobbies: [{ name: '', description: '' }],
    customSection_1: { title: 'Thông tin riêng', content: '' },
  },
});

const render = (template) => {
  const { component: Template } = TEMPLATE_REGISTRY[template];
  const root = document.createElement('div');
  root.innerHTML = renderToStaticMarkup(
    <Template cvData={cvData(template)} selectedSection={null} onSectionClick={() => {}} onUpdateSectionData={() => {}} />,
  );
  return root;
};

const isShown = (el, root) => {
  for (let node = el; node && node !== root; node = node.parentElement) if (node.style.display === 'none') return false;
  return true;
};
const shown = (root, selector) => [...root.querySelectorAll(selector)].filter((el) => isShown(el, root));

describe('hideEmptyCvParts', () => {
  it.each(Object.keys(TEMPLATE_REGISTRY))('mẫu %s: không còn ô trống, giữ nội dung đã nhập', (template) => {
    const root = render(template);
    const displays = () => [...root.querySelectorAll('*')].map((el) => el.style.display);
    const before = displays();
    const { restore } = hideEmptyCvParts(root);

    const fields = shown(root, '[data-placeholder]');
    expect(fields.filter((el) => el.textContent.trim() === '')).toEqual([]);
    const text = fields.map((el) => el.textContent).join('|');
    for (const kept of ['Minh Nguyen', 'minh@example.test', 'Hà Nội', 'Java', 'Alpha']) expect(text).toContain(kept);
    // Nhãn không có giá trị, phần chỉ có tiêu đề
    for (const gone of ['Website', 'Thông tin riêng']) expect(text).not.toContain(gone);
    // liên hệ, thông tin cá nhân, kỹ năng, kinh nghiệm
    expect(shown(root, '.cv-section')).toHaveLength(4);
    expect(shown(root, '[data-cv-contact]')).toHaveLength(2);
    expect(shown(root, '[data-cv-contact-separator]').length).toBeLessThanOrEqual(1);

    restore();
    expect(displays()).toEqual(before);
  });
});
