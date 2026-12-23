/**
 * Tính ngày cho trang Lịch. Ngày là chuỗi "yyyy-MM-dd" theo giờ Việt Nam, cộng trừ trên UTC, nên không lệch
 * ngày khi trình duyệt ở múi giờ khác hoặc nơi có đổi giờ mùa hè.
 */
const DAY_MS = 86400000;

const toUtc = (key) => new Date(`${key}T00:00:00Z`);
const toKey = (date) => date.toISOString().slice(0, 10);

/** Hôm nay ở Việt Nam. */
export function todayKey(now = new Date()) {
  return toKey(new Date(now.getTime() + 7 * 3600000));
}

/** Ngày có thật, dạng yyyy-MM-dd, trong khoảng năm hợp lý (dùng để kiểm tra tham số trên URL). */
export function isDayKey(value) {
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(value || '')) return false;
  const d = toUtc(value);
  return !Number.isNaN(d.getTime()) && toKey(d) === value;
}

export const addDays = (key, n) => toKey(new Date(toUtc(key).getTime() + n * DAY_MS));

/** Số ngày từ a tới b (âm nếu b ở trước a). */
export const daysBetween = (a, b) => Math.round((toUtc(b) - toUtc(a)) / DAY_MS);

export const monthOf = (key) => key.slice(0, 7);

/** Ngày đầu của tháng cách tháng chứa `key` n tháng. */
export function shiftMonth(key, n) {
  const d = toUtc(`${monthOf(key)}-01`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return toKey(d);
}

/** Các ngày trên lưới tháng: tuần bắt đầu Thứ Hai, gồm cả ngày tháng trước / sau cho đủ tuần. */
export function monthGrid(key) {
  const first = `${monthOf(key)}-01`;
  const last = addDays(shiftMonth(key, 1), -1);
  const mondayIndex = (k) => (toUtc(k).getUTCDay() + 6) % 7;
  const start = addDays(first, -mondayIndex(first));
  const end = addDays(last, 6 - mondayIndex(last));
  return Array.from({ length: daysBetween(start, end) + 1 }, (_, i) => addDays(start, i));
}

/** Giờ từ backend đã là giờ Việt Nam ("2026-12-23T09:00:00") nên phần ngày lấy thẳng từ chuỗi. */
export const eventDay = (event) => event.at.slice(0, 10);
export const eventTime = (event) => event.at.slice(11, 16);

/** Giờ kết thúc "HH:mm" của buổi phỏng vấn. */
export function eventEndTime(event) {
  const end = new Date(new Date(`${event.at.slice(0, 16)}Z`).getTime() + (event.durationMinutes || 0) * 60000);
  return end.toISOString().slice(11, 16);
}

/** { "yyyy-MM-dd": [mục] }; trong mỗi ngày phỏng vấn đứng trước hạn nộp, rồi theo giờ. */
export function groupByDay(events) {
  const days = {};
  const rank = (e) => (e.type === 'INTERVIEW' ? 0 : 1);
  for (const e of events) (days[eventDay(e)] ||= []).push(e);
  for (const list of Object.values(days)) list.sort((a, b) => rank(a) - rank(b) || a.at.localeCompare(b.at));
  return days;
}

/** Định dạng ngày theo ngôn ngữ đang dùng; options như Intl.DateTimeFormat. */
export function formatDay(key, locale, options) {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(toUtc(key));
}
