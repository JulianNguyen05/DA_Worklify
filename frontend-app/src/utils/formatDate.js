import { locale } from '@/i18n';
import { parseServerDate } from './serverDate';

/**
 * Định dạng ngày giờ dùng chung cho mọi trang: ngày "dd/MM/yyyy", có giờ "HH:mm dd/MM/yyyy".
 * Thời điểm từ backend là giờ Việt Nam không kèm múi giờ nên đọc qua parseServerDate và luôn hiển thị
 * theo giờ Việt Nam (khớp APP_TIMEZONE của backend), máy ở múi giờ khác cũng thấy cùng một ngày.
 * Thứ tự ngày/tháng cố định (không theo en-US "MM/dd") để giao diện hai ngôn ngữ không đọc nhầm.
 * Giá trị trống hoặc không đọc được trả về `fallback`.
 */
const TIME_ZONE = 'Asia/Ho_Chi_Minh';

const partsFormatter = new Intl.DateTimeFormat(locale, {
  timeZone: TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function parts(value) {
  const d = parseServerDate(value);
  if (!d) return null;
  const p = Object.fromEntries(partsFormatter.formatToParts(d).map(({ type, value: v }) => [type, v]));
  return p;
}

/** "22/12/2026" */
export function formatDate(value, fallback = '') {
  const p = parts(value);
  return p ? `${p.day}/${p.month}/${p.year}` : fallback;
}

/** "23:59 22/12/2026" */
export function formatDateTime(value, fallback = '') {
  const p = parts(value);
  return p ? `${p.hour}:${p.minute} ${p.day}/${p.month}/${p.year}` : fallback;
}

/** "22/12" (danh sách gọn, cùng năm) */
export function formatDayMonth(value, fallback = '') {
  const p = parts(value);
  return p ? `${p.day}/${p.month}` : fallback;
}

/** "23:59 22/12" */
export function formatTimeDayMonth(value, fallback = '') {
  const p = parts(value);
  return p ? `${p.hour}:${p.minute} ${p.day}/${p.month}` : fallback;
}
