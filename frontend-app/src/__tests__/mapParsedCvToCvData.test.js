import { describe, expect, it } from 'vitest';
import mapParsedCvToCvData from '@/components/cv-builder/shared/mapParsedCvToCvData';

// Dữ liệu đúng dạng backend-ml /parser/extract trả về (snake_case)
const parsedCv = {
  full_name: { value: 'Nguyễn Văn An', confidence: 0.7 },
  location: { value: 'Cầu Giấy, Hà Nội', confidence: 0.8 },
  contact: {
    email: { value: 'an@example.com', confidence: 0.95 },
    phone: { value: '0912345678', confidence: 0.85 },
    github_url: { value: 'github.com/an', confidence: 0.9 },
  },
  summary_text: 'Kỹ sư backend',
  experiences: [{
    company: { value: 'Công ty ABC' }, job_title: { value: 'Backend Developer' },
    start_date: { value: '03/2022' }, end_date: { value: 'Hiện tại' }, raw_text: '- Xây dựng REST API',
  }],
  educations: [{ school: { value: 'Đại học Bách khoa' }, degree: null, start_date: { value: '2017' }, raw_text: '' }],
  skills: [{ name: 'Java', confidence: 0.9 }, { name: 'Docker', confidence: 0.9 }],
  warnings: [],
};

describe('mapParsedCvToCvData', () => {
  it('điền thông tin cá nhân và liên hệ theo đúng thứ tự ô của mẫu CV', () => {
    const data = mapParsedCvToCvData(parsedCv);
    expect(data.personalInfo.fullName).toBe('Nguyễn Văn An');
    expect(data.objective).toBe('Kỹ sư backend');
    expect(data.contactInfo.map((c) => c.label)).toEqual(
      ['Ngày sinh', 'Giới tính', 'Số điện thoại', 'Email', 'Website', 'Địa chỉ']);
    expect(data.contactInfo.find((c) => c.label === 'Website').value).toBe('github.com/an');
    expect(data.contactInfo.find((c) => c.label === 'Địa chỉ').value).toBe('Cầu Giấy, Hà Nội');
  });

  it('ghép thời gian và giữ trường trống khi thiếu dữ liệu', () => {
    const data = mapParsedCvToCvData(parsedCv);
    expect(data.experience[0]).toEqual({
      duration: '03/2022 - Hiện tại', company: 'Công ty ABC', role: 'Backend Developer',
      description: '- Xây dựng REST API',
    });
    expect(data.education[0]).toMatchObject({ duration: '2017', school: 'Đại học Bách khoa', major: '' });
    expect(data.skills.map((s) => s.name)).toEqual(['Java', 'Docker']);
  });

  it('không lỗi khi không có dữ liệu', () => {
    expect(mapParsedCvToCvData(null)).toEqual({});
    const empty = mapParsedCvToCvData({});
    expect(empty.experience).toEqual([]);
    expect(empty.personalInfo.fullName).toBe('');
  });
});
