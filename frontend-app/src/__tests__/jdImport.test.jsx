// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jdTextToHtml, leftoverFromPreviousJd, mapJdToForm } from '@/components/job-form/jdToForm';
import JdImportModal from '@/components/job-form/JdImportModal';
import employerService from '@/features/employer/employerService';

vi.mock('@/features/employer/employerService', () => ({ default: { importJd: vi.fn() } }));

describe('jdTextToHtml', () => {
  it('gom gạch đầu dòng thành danh sách, tiêu đề nhỏ in đậm', () => {
    expect(jdTextToHtml('Giới thiệu\n- A\n- B\n## Quyền lợi\n- C')).toBe(
      '<p>Giới thiệu</p><ul><li><p>A</p></li><li><p>B</p></li></ul><p><strong>Quyền lợi</strong></p><ul><li><p>C</p></li></ul>');
    expect(jdTextToHtml('')).toBe('');
  });

  it('không cho HTML trong JD lọt vào form', () => {
    expect(jdTextToHtml('- <img src=x onerror=alert(1)> C&C')).toBe(
      '<ul><li><p>&lt;img src=x onerror=alert(1)&gt; C&amp;C</p></li></ul>');
  });
});

describe('mapJdToForm', () => {
  it('chỉ trả ô đọc được, báo tên ô còn thiếu', () => {
    const { values, filled, missing } = mapJdToForm({
      title: 'Kế toán', deadline: '2027-01-31', salaryMin: 10, salaryMax: null, description: 'Làm báo cáo', requirements: '',
    });
    expect(values).toEqual({
      title: 'Kế toán', expiresAt: '2027-01-31T23:59', salaryMin: 10, salaryMax: '', salaryRange: '', description: '<p>Làm báo cáo</p>',
    });
    expect(filled).toHaveLength(4);
    expect(missing).toEqual(['Địa điểm làm việc', 'Lĩnh vực', 'Hình thức làm việc (giữ lựa chọn trên form)', 'Yêu cầu ứng viên']);
  });
});

describe('leftoverFromPreviousJd', () => {
  it('xoá ô lấy từ JD trước, giữ ô người dùng đã sửa', () => {
    const form = { title: 'Kế toán trưởng', location: 'Hà Nội', salaryMin: 12, industry: 'Khác' };
    expect(leftoverFromPreviousJd(form, { title: 'Kế toán', location: 'Hà Nội', salaryMin: 12 }, { title: '', location: '', salaryMin: '' }))
      .toEqual({ location: '', salaryMin: '' });
  });
});

describe('JdImportModal', () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  let root;
  const button = (text) => [...document.querySelectorAll('button')].find((b) => b.textContent.includes(text));
  const mount = async (props) => {
    root = createRoot(document.body.appendChild(document.createElement('div')));
    await act(async () => root.render(<JdImportModal isOpen onClose={() => {}} {...props} />));
  };
  const type = (value) => act(async () => {
    const box = document.querySelector('textarea');
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(box, value);
    box.dispatchEvent(new Event('input', { bubbles: true }));
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    document.body.innerHTML = '';
    vi.clearAllMocks();
  });

  it('dán đủ chữ mới bấm được, xong trả dữ liệu cho form', async () => {
    const onParsed = vi.fn();
    employerService.importJd.mockResolvedValue({ data: { title: 'Kế toán' } });
    await mount({ onParsed });
    expect(button('Điền vào form').disabled).toBe(true);
    const jd = 'Vị trí: Kế toán. Mô tả công việc: lập báo cáo thuế.';
    await type(jd);
    await act(async () => button('Điền vào form').click());
    expect(employerService.importJd).toHaveBeenCalledWith({ text: jd });
    expect(onParsed).toHaveBeenCalledWith({ title: 'Kế toán' });
  });

  it('lỗi thì hiện thông báo và giữ nguyên chữ đã dán', async () => {
    employerService.importJd.mockRejectedValue({ response: { data: { message: 'Dịch vụ đọc JD đang gặp sự cố.' } } });
    await mount({ onParsed: vi.fn() });
    await type('x'.repeat(50));
    await act(async () => button('Điền vào form').click());
    expect(document.body.textContent).toContain('Dịch vụ đọc JD đang gặp sự cố.');
    expect(document.querySelector('textarea').value).toHaveLength(50);
  });
});
