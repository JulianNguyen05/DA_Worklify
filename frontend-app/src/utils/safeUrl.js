/**
 * Link do người dùng nhập (website công ty, link dự án...) -> URL an toàn để đặt vào href, hoặc null.
 * Chỉ nhận http/https; thiếu giao thức thì thêm https:// (như withProtocol ở trang công khai).
 * Chặn `javascript:`, `data:`... vì các giá trị này lưu được qua API.
 */
export function safeUrl(url) {
  if (url == null) return null;
  const raw = String(url).trim();
  if (!raw) return null;
  // Có giao thức khác http/https (javascript:, data:, vbscript:...) -> từ chối, không tự thêm https://
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw) && !/^https?:\/\//i.test(raw)) {
    // "example.com:8080/..." không phải giao thức: phần trước ":" có dấu chấm và sau ":" là cổng
    if (!/^[^/:]+\.[^/:]+:\d+(\/|$)/.test(raw)) return null;
  }
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const u = new URL(withScheme);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null;
  } catch {
    return null;
  }
}

export default safeUrl;
