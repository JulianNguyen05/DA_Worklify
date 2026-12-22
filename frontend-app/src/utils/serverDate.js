// Backend trả LocalDateTime theo giờ Việt Nam và không kèm múi giờ ("2026-12-22T23:59:00").
// new Date() đọc chuỗi đó theo múi giờ của trình duyệt, nên máy ở múi giờ khác sẽ so hạn nộp lệch vài giờ.
const SERVER_OFFSET = '+07:00';

/** Đọc thời điểm từ backend; chuỗi không có múi giờ được hiểu là giờ Việt Nam. */
export function parseServerDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  const s = String(value);
  const hasZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(s);
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(s);
  const d = new Date(hasZone ? s : `${isDateOnly ? `${s}T00:00:00` : s}${SERVER_OFFSET}`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Hạn đã qua chưa (so theo đồng hồ thật, không phụ thuộc múi giờ máy). */
export function isPast(value, now = new Date()) {
  const d = parseServerDate(value);
  return !!d && d.getTime() <= now.getTime();
}
