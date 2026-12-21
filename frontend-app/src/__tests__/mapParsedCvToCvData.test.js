import { describe, expect, it } from 'vitest';
import mapParsedCvToCvData, { buildParsedCvNotice } from '@/components/cv-builder/shared/mapParsedCvToCvData';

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

  it('điền các mục mới: chức danh, ngày sinh, giới tính, GPA, mô tả theo dòng', () => {
    const data = mapParsedCvToCvData({
      ...parsedCv,
      job_title: { value: 'Lập trình viên Backend' },
      date_of_birth: { value: '15/08/1999' },
      gender: { value: 'Nam' },
      experiences: [{
        company: { value: 'Công ty ABC' }, description: 'Xây dựng REST API\nTối ưu <b>MySQL</b>',
        raw_text: 'Công ty ABC 03/2022 - Hiện tại\nXây dựng REST API',
      }],
      educations: [{ school: { value: 'Đại học Bách khoa' }, gpa: { value: '3.2/4' }, description: '' }],
    });
    expect(data.personalInfo.jobTitle).toBe('Lập trình viên Backend');
    expect(data.contactInfo.find((c) => c.label === 'Ngày sinh').value).toBe('15/08/1999');
    expect(data.contactInfo.find((c) => c.label === 'Giới tính').value).toBe('Nam');
    // Chỉ các dòng mô tả, không lặp tên công ty/thời gian; thẻ HTML trong file bị bỏ
    expect(data.experience[0].description).toBe('- Xây dựng REST API\n- Tối ưu MySQL');
    expect(data.education[0]).toMatchObject({ gpa: '3.2/4', description: '' });
  });

  it('đọc ngoại ngữ, chứng chỉ, dự án, hoạt động, giải thưởng, sở thích', () => {
    const data = mapParsedCvToCvData({
      ...parsedCv,
      languages: [{ name: { value: 'Tiếng Anh' }, level: { value: 'TOEIC 850' } }, { name: { value: 'Tiếng Nhật' } }],
      certifications: [{ name: { value: 'AWS Cloud Practitioner' }, issuer: { value: 'Amazon' }, date: { value: '2023' } }],
      projects: [{
        name: { value: 'Quản lý kho' }, role: { value: 'Backend' }, start_date: { value: '01/2023' },
        end_date: { value: '06/2023' }, description: 'Thiết kế API',
      }],
      activities: [{ organization: { value: 'CLB Tin học' }, role: { value: 'Trưởng ban' }, description: '' }],
      awards: [{ title: { value: 'Giải Nhì Olympic' }, date: { value: '2020' } }],
      hobbies: ['Đọc sách', '<img src=x onerror=alert(1)>'],
    });
    // Mẫu không có mục ngoại ngữ -> nằm cuối mục Kỹ năng
    expect(data.skills.slice(2)).toEqual([
      { name: 'Tiếng Anh', description: 'Ngoại ngữ — TOEIC 850' },
      { name: 'Tiếng Nhật', description: 'Ngoại ngữ' },
    ]);
    expect(data.certifications).toEqual([{ date: '2023', name: 'AWS Cloud Practitioner', issuer: 'Amazon' }]);
    expect(data.projects).toEqual([
      { duration: '01/2023 - 06/2023', name: 'Quản lý kho', role: 'Backend', description: '- Thiết kế API' }]);
    expect(data.activities).toEqual([{ duration: '', organization: 'CLB Tin học', role: 'Trưởng ban', description: '' }]);
    expect(data.awards).toEqual([{ date: '2020', title: 'Giải Nhì Olympic', issuer: '' }]);
    expect(data.hobbies).toEqual([{ name: 'Đọc sách' }]);   // thẻ HTML bị bỏ, còn rỗng thì bỏ luôn
  });

  it('thông báo liệt kê cảnh báo và các mục không đọc được', () => {
    const notice = buildParsedCvNotice({
      ...parsedCv,
      warnings: ['CV được đọc bằng nhận dạng chữ (OCR)'],
      languages: [{ name: { value: 'Tiếng Anh' } }],
      projects: [{ name: { value: 'Quản lý kho' } }],
    });
    expect(notice.items[0]).toBe('CV được đọc bằng nhận dạng chữ (OCR)');
    expect(notice.items).toContain('Ngoại ngữ được đưa vào mục Kỹ năng vì mẫu Worklify không có mục riêng.');
    expect(notice.items.at(-1)).toBe('Không tìm thấy chứng chỉ, hoạt động, giải thưởng trong file, bạn cần tự thêm nếu có.');
  });
});
