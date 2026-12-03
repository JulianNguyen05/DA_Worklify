import { describe, expect, it } from 'vitest';
import mapImportedCvJson, { UnrecognizedCvJsonError } from '@/components/cv-builder/shared/mapExternalCvJson';
import { toSafeText } from '@/components/cv-builder/shared/safeText';
import { buildParsedCvNotice } from '@/components/cv-builder/shared/mapParsedCvToCvData';

const external = (json, embeddedFileName = 'resume.json') => ({
  rawText: JSON.stringify(json), source: 'EXTERNAL', embeddedFileName,
});

// Chuẩn JSON Resume (jsonresume.org)
const JSON_RESUME = {
  basics: {
    name: 'Trần Thị Bình', label: 'Java Developer', email: 'binh@example.com', phone: '0987654321',
    url: 'https://binh.dev', summary: 'Lập trình viên backend.',
    location: { address: 'Quận 7', city: 'TP. Hồ Chí Minh', countryCode: 'VN' },
    profiles: [{ network: 'GitHub', username: 'binhtran', url: 'https://github.com/binhtran' }],
  },
  work: [{
    name: 'FPT Software', position: 'Java Developer', startDate: '2022-01-01',
    summary: 'Phát triển hệ thống nhân sự.', highlights: ['Xây dựng REST API', 'Tối ưu MySQL'],
  }],
  volunteer: [{ organization: 'CLB Lập trình', position: 'Mentor', startDate: '2020-09', endDate: '2021-06' }],
  education: [{ institution: 'ĐH KHTN', studyType: 'Cử nhân', area: 'CNTT', startDate: '2017', endDate: '2021', score: '3.4' }],
  skills: [{ name: 'Java', level: 'Thành thạo', keywords: ['Spring Boot', 'JPA'] }],
  languages: [{ language: 'Tiếng Anh', fluency: 'IELTS 6.5' }],
  certificates: [{ name: 'AWS Cloud Practitioner', issuer: 'Amazon', date: '2023-05-10' }],
  awards: [{ title: 'Sinh viên 5 tốt', awarder: 'ĐH KHTN', date: '2020-12' }],
  projects: [{ name: 'Website bán sách', roles: ['Backend'], description: 'Có giỏ hàng.', keywords: ['Java', 'MySQL'] }],
  interests: [{ name: 'Đọc sách' }],
  references: [{ name: 'Nguyễn Văn C', reference: 'Trưởng nhóm tại FPT' }],
};

describe('mapImportedCvJson', () => {
  it('JSON của Worklify được dùng nguyên, không kèm thông báo', () => {
    const worklify = { settings: {}, layout: {}, data: { personalInfo: { fullName: 'An', jobTitle: '' } } };
    const { data, notice } = mapImportedCvJson({ rawText: JSON.stringify(worklify), source: 'WORKLIFY' });
    expect(data.personalInfo.fullName).toBe('An');
    expect(notice).toBeNull();
  });

  it('chuyển JSON Resume sang dữ liệu Worklify', () => {
    const { data, notice } = mapImportedCvJson(external(JSON_RESUME));
    expect(data.personalInfo).toEqual({ fullName: 'Trần Thị Bình', jobTitle: 'Java Developer' });
    const contact = Object.fromEntries(data.contactInfo.map((c) => [c.label, c.value]));
    expect(contact).toMatchObject({
      Email: 'binh@example.com', 'Số điện thoại': '0987654321', Website: 'https://binh.dev',
      'Địa chỉ': 'Quận 7, TP. Hồ Chí Minh, VN', GitHub: 'https://github.com/binhtran',
    });
    expect(data.objective).toBe('Lập trình viên backend.');
    expect(data.experience).toEqual([{
      duration: '01/2022', company: 'FPT Software', role: 'Java Developer',
      description: 'Phát triển hệ thống nhân sự.\n- Xây dựng REST API\n- Tối ưu MySQL',
    }]);
    expect(data.activities[0]).toMatchObject({ organization: 'CLB Lập trình', role: 'Mentor', duration: '09/2020 - 06/2021' });
    expect(data.education[0]).toMatchObject({ school: 'ĐH KHTN', major: 'Cử nhân - CNTT', gpa: '3.4', duration: '2017 - 2021' });
    expect(data.skills).toEqual([
      { name: 'Java', description: 'Thành thạo — Spring Boot, JPA' },
      { name: 'Tiếng Anh', description: 'Ngoại ngữ — IELTS 6.5' },
    ]);
    expect(data.certifications[0]).toEqual({ date: '05/2023', name: 'AWS Cloud Practitioner', issuer: 'Amazon' });
    expect(data.awards[0]).toEqual({ date: '12/2020', title: 'Sinh viên 5 tốt', issuer: 'ĐH KHTN' });
    expect(data.projects[0]).toMatchObject({ name: 'Website bán sách', role: 'Backend', description: 'Có giỏ hàng.\nCông nghệ: Java, MySQL' });
    expect(data.hobbies).toEqual([{ name: 'Đọc sách' }]);
    expect(data.references[0]).toMatchObject({ name: 'Nguyễn Văn C', company: 'Trưởng nhóm tại FPT' });
    expect(notice.items[0]).toContain('JSON Resume');
    expect(notice.items.join(' ')).toContain('Ngoại ngữ');
  });

  it('chuyển Reactive Resume (sections.*.items, mô tả HTML, mục ẩn)', () => {
    const reactive = {
      basics: { name: 'Lê Văn D', headline: 'Frontend Developer', email: 'd@x.com', url: { label: '', href: 'https://d.dev' } },
      sections: {
        summary: { content: '<p>Yêu thích <strong>React</strong></p>' },
        experience: { items: [
          { company: 'VNG', position: 'Frontend', date: 'Jan 2021 - Present', summary: '<ul><li>Làm UI</li><li>Viết test</li></ul>' },
          { company: 'Ẩn', position: 'x', visible: false },
        ] },
        education: { items: [{ institution: 'ĐH Bách khoa', studyType: 'Kỹ sư', area: 'Phần mềm', date: '2016 - 2021' }] },
        skills: { items: [{ name: 'React', description: 'Nâng cao' }] },
        profiles: { items: [{ network: 'LinkedIn', url: { href: 'https://linkedin.com/in/d' } }] },
      },
    };
    const { data, notice } = mapImportedCvJson(external(reactive));
    expect(data.objective).toBe('Yêu thích React');
    expect(data.experience).toHaveLength(1);
    expect(data.experience[0]).toMatchObject({ company: 'VNG', duration: 'Jan 2021 - Present', description: '- Làm UI\n- Viết test' });
    expect(data.education[0].major).toBe('Kỹ sư - Phần mềm');
    expect(data.contactInfo.find((c) => c.label === 'Website').value).toBe('https://d.dev');
    expect(data.contactInfo.find((c) => c.label === 'LinkedIn').value).toBe('https://linkedin.com/in/d');
    expect(notice.items[0]).toContain('Reactive Resume');
  });

  it('đọc định dạng lạ theo tên trường, cả tiếng Việt không dấu', () => {
    const custom = {
      thongTin: { hoTen: 'Phạm E', soDienThoai: '0911222333' },
      kinhNghiem: [{ congTy: 'Công ty ABC', chucDanh: 'Tester', from: '2021-03', to: '2023-04' }],
      hocVan: [{ truong: 'ĐH Cần Thơ', chuyenNganh: 'HTTT' }],
      kyNang: ['Selenium', 'Postman'],
    };
    const { data, notice } = mapImportedCvJson(external(custom, 'data.json'));
    expect(data.personalInfo.fullName).toBe('Phạm E');
    expect(data.contactInfo.find((c) => c.label === 'Số điện thoại').value).toBe('0911222333');
    expect(data.experience[0]).toMatchObject({ company: 'Công ty ABC', role: 'Tester', duration: '03/2021 - 04/2023' });
    expect(data.education[0]).toMatchObject({ school: 'ĐH Cần Thơ', major: 'HTTT' });
    expect(data.skills.map((s) => s.name)).toEqual(['Selenium', 'Postman']);
    expect(notice.items[0]).toContain('không quen thuộc');
  });

  it('chặn HTML / script trong dữ liệu từ file', () => {
    const evil = { basics: { name: '<img src=x onerror=alert(1)>An' }, work: [{ name: '<script>alert(1)</script>ACME' }] };
    const { data } = mapImportedCvJson(external(evil));
    expect(data.personalInfo.fullName).toBe('An');
    expect(data.experience[0].company).not.toContain('<');
    expect(JSON.stringify(data)).not.toMatch(/<img|<script|onerror=/);
  });

  it('báo lỗi khi JSON không giống CV', () => {
    expect(() => mapImportedCvJson(external({ foo: 1, bar: [1, 2] }))).toThrow(UnrecognizedCvJsonError);
    expect(() => mapImportedCvJson({ rawText: 'không phải json' })).toThrow(UnrecognizedCvJsonError);
  });
});

describe('toSafeText', () => {
  it('giữ chữ thường, bỏ thẻ và escape ký tự đặc biệt', () => {
    expect(toSafeText('<b>Java</b> & Spring')).toBe('Java &amp; Spring');
    expect(toSafeText('a < b')).toBe('a &lt; b');
    expect(toSafeText(null)).toBe('');
    expect(toSafeText({ x: 1 })).toBe('');
  });
});

describe('buildParsedCvNotice', () => {
  it('liệt kê mọi cảnh báo của CV trơn và nhắc kiểm tra lại', () => {
    const notice = buildParsedCvNotice({ warnings: ['Đọc bằng OCR', 'Không nhận ra họ tên'] });
    expect(notice.title).toMatch(/kiểm tra lại/);
    expect(notice.items.slice(0, 2)).toEqual(['Đọc bằng OCR', 'Không nhận ra họ tên']);
    expect(notice.items).toHaveLength(3);
  });
});
