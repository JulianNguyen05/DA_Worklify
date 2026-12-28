import { tx } from '@/i18n';

const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Chữ từ backend ("- " gạch đầu dòng, "## " tiêu đề nhỏ) thành HTML cho RichTextEditor. */
export function jdTextToHtml(text) {
  const html = [];
  let items = [];
  const closeList = () => {
    if (items.length) html.push(`<ul>${items.map((i) => `<li><p>${i}</p></li>`).join('')}</ul>`);
    items = [];
  };
  for (const line of (text || '').split('\n')) {
    const content = escapeHtml(line.trim());
    if (!content) continue;
    if (content.startsWith('- ')) {
      items.push(content.slice(2));
      continue;
    }
    closeList();
    html.push(content.startsWith('## ') ? `<p><strong>${content.slice(3)}</strong></p>` : `<p>${content}</p>`);
  }
  closeList();
  return html.join('');
}

// Trường của form ↔ tên hiển thị trong thông báo sau khi nhập
const FIELDS = [
  ['title', tx('Tiêu đề công việc')],
  ['location', tx('Địa điểm làm việc')],
  ['industry', tx('Lĩnh vực')],
  ['workType', tx('Hình thức làm việc')],
  ['salary', tx('Mức lương')],
  ['expiresAt', tx('Hạn nộp hồ sơ')],
  ['description', tx('Mô tả công việc')],
  ['requirements', tx('Yêu cầu ứng viên')],
];

/**
 * Kết quả đọc JD → các ô cần điền của form đăng tin. Ô không đọc được không có trong `values` (giữ nguyên giá trị
 * đang có) và tên của nó nằm trong `missing`.
 */
export function mapJdToForm(jd) {
  const values = {};
  const put = (key, value) => { if (value) values[key] = value; };
  put('title', jd.title);
  put('location', jd.location);
  put('industry', jd.industry);
  put('workType', jd.workType);
  put('expiresAt', jd.deadline && `${jd.deadline}T23:59`);
  put('description', jdTextToHtml(jd.description));
  put('requirements', jdTextToHtml(jd.requirements));
  const hasSalary = jd.salaryMin != null || jd.salaryMax != null || Boolean(jd.salaryText);
  if (hasSalary) {
    // Ba ô lương đi cùng nhau, không trộn số của JD với số đang có trên form
    values.salaryMin = jd.salaryMin ?? '';
    values.salaryMax = jd.salaryMax ?? '';
    values.salaryRange = jd.salaryText || '';
  }
  // Hình thức luôn có sẵn một lựa chọn trên form nên phải nói rõ, nếu không dễ tưởng là đọc từ JD
  const missingLabel = (key, label) => (key === 'workType' ? tx('Hình thức làm việc (giữ lựa chọn trên form)') : label);
  const isFilled = (key) => (key === 'salary' ? hasSalary : key in values);
  return {
    values,
    filled: FIELDS.filter(([key]) => isFilled(key)).map(([, label]) => label),
    missing: FIELDS.filter(([key]) => !isFilled(key)).map(([key, label]) => missingLabel(key, label)),
  };
}

/**
 * Nhập JD thứ hai: ô lấy từ JD trước mà người dùng chưa sửa thì đưa về trống, để tin mới không mang lương hay địa
 * điểm của JD cũ. Ô người dùng tự nhập giữ nguyên.
 */
export function leftoverFromPreviousJd(form, previousValues, emptyForm) {
  const reset = {};
  for (const [key, value] of Object.entries(previousValues)) {
    if (form[key] === value) reset[key] = emptyForm[key];
  }
  return reset;
}
