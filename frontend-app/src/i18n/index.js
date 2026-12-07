// src/i18n/index.js
/**
 * Đa ngôn ngữ (Tiếng Việt / English) cho giao diện Worklify.
 *
 * Cách dùng: bọc chữ hiển thị bằng tx("Chữ tiếng Việt") hoặc tx("Còn {{v0}} lần thử", { v0: n }).
 * - Khoá chính là câu tiếng Việt: chọn Tiếng Việt thì trả nguyên câu, chọn English thì tra trong en.json
 *   (thiếu bản dịch thì vẫn hiện tiếng Việt, và môi trường dev ghi cảnh báo để bổ sung).
 * - Ngôn ngữ đọc một lần khi tải trang (localStorage), đổi ngôn ngữ thì tải lại trang. Nhờ vậy tx()
 *   dùng được ở mọi nơi — cả trong file cấu hình và service, không chỉ trong component React.
 * - KHÔNG dịch nội dung CV (tiêu đề mục, nhãn liên hệ trong mẫu CV): đó là dữ liệu của CV, và bản PDF
 *   xuất ra phải giống hệt trình tạo CV.
 */
import en from './en.json';

const STORAGE_KEY = 'worklify.lang';

export const LANGUAGES = [
  { code: 'vi', label: 'Tiếng Việt', short: 'VI' },
  { code: 'en', label: 'English', short: 'EN' },
];

const detect = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'vi' || saved === 'en') return saved;
  } catch {
    /* localStorage bị chặn: dùng mặc định */
  }
  return 'vi';
};

/** Ngôn ngữ đang dùng: 'vi' | 'en' */
export const lang = detect();

/** Locale cho toLocaleDateString / toLocaleString / Intl.NumberFormat */
export const locale = lang === 'en' ? 'en-US' : 'vi-VN';

if (typeof document !== 'undefined') {
  document.documentElement.lang = lang;
  if (lang === 'en') document.title = 'Worklify - Recruitment platform';
}

const reported = new Set();

/** Dịch một câu tiếng Việt sang ngôn ngữ đang dùng; {{tên}} được thay bằng vars.tên. */
export function tx(text, vars) {
  if (!text) return text ?? "";
  let out = text;
  if (lang === 'en') {
    const translated = en[text];
    if (translated !== undefined) {
      out = translated;
    } else if (import.meta.env?.DEV && !reported.has(text)) {
      reported.add(text);
      console.warn('[i18n] Thiếu bản dịch tiếng Anh:', JSON.stringify(text));
    }
  }
  if (vars) {
    out = out.replace(/\{\{(\w+)\}\}/g, (_, key) => (vars[key] ?? '').toString());
  }
  return out;
}

/** Đổi ngôn ngữ rồi tải lại trang để mọi chữ (kể cả trong file cấu hình) theo ngôn ngữ mới. */
export function setLanguage(code) {
  if (code === lang) return;
  try {
    localStorage.setItem(STORAGE_KEY, code);
  } catch {
    /* không lưu được thì thôi, vẫn tải lại */
  }
  window.location.reload();
}

export default tx;
