import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/features/candidate/candidateService', () => ({
  default: { importDigitalPdf: vi.fn(), extractCv: vi.fn() },
}));

import candidateService from '@/features/candidate/candidateService';
import { importCvFile, isAcceptedCvFile } from '@/features/candidate/importCvFile';

const pdf = { name: 'cv.pdf', type: 'application/pdf' };
const png = { name: 'cv.png', type: 'image/png' };
const parsed = { data: { full_name: { value: 'Trần Thị Lan' }, job_title: { value: 'Frontend Developer' }, warnings: [] } };
const httpError = (status) => Object.assign(new Error('http'), { response: { status, data: { message: `lỗi ${status}` } } });

describe('importCvFile', () => {
  beforeEach(() => vi.clearAllMocks());

  it('PDF có dữ liệu CV ẩn được khôi phục, không cần đọc nội dung', async () => {
    candidateService.importDigitalPdf.mockResolvedValue({
      data: { source: 'WORKLIFY', rawText: JSON.stringify({ settings: {}, layout: {}, data: { personalInfo: { fullName: 'Lan' } } }) },
    });
    const result = await importCvFile(1, pdf);
    expect(result).toMatchObject({ source: 'embedded', data: { personalInfo: { fullName: 'Lan' } } });
    expect(candidateService.extractCv).not.toHaveBeenCalled();
  });

  it('JSON nhúng không phải dữ liệu CV thì cũng chuyển sang đọc nội dung', async () => {
    candidateService.importDigitalPdf.mockResolvedValue({ data: { source: 'EXTERNAL', rawText: '{"invoice": 1}' } });
    candidateService.extractCv.mockResolvedValue(parsed);
    expect((await importCvFile(1, pdf)).source).toBe('parsed');
  });

  it('PDF thường (422 ở bước khôi phục) chuyển sang đọc nội dung', async () => {
    candidateService.importDigitalPdf.mockRejectedValue(httpError(422));
    candidateService.extractCv.mockResolvedValue(parsed);
    const result = await importCvFile(1, pdf, { useAi: true });
    expect(candidateService.extractCv).toHaveBeenCalledWith(1, pdf, 'on');
    expect(result.source).toBe('parsed');
    expect(result.data.personalInfo).toEqual({ fullName: 'Trần Thị Lan', jobTitle: 'Frontend Developer' });
    expect(result.notice.items.length).toBeGreaterThan(0);
  });

  it('ảnh đi thẳng sang đọc nội dung; lỗi khác 422 thì báo luôn', async () => {
    candidateService.extractCv.mockResolvedValue(parsed);
    await importCvFile(1, png);
    expect(candidateService.importDigitalPdf).not.toHaveBeenCalled();
    expect(candidateService.extractCv).toHaveBeenCalledWith(1, png, 'auto');

    candidateService.importDigitalPdf.mockRejectedValue(httpError(413));
    await expect(importCvFile(1, pdf)).rejects.toMatchObject({ response: { status: 413 } });
  });

  it('chỉ nhận PDF và ảnh', () => {
    expect(isAcceptedCvFile(pdf)).toBe(true);
    expect(isAcceptedCvFile({ name: 'CV.PDF', type: '' })).toBe(true);
    expect(isAcceptedCvFile(png)).toBe(true);
    expect(isAcceptedCvFile({ name: 'cv.docx', type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })).toBe(false);
  });
});
