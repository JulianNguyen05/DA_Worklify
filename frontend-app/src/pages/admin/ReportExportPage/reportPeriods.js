import { addDays, monthOf, shiftMonth, todayKey } from '@/features/calendar/calendarDates';
import { tx } from '@/i18n';

/** Khoảng ngày chọn nhanh, tính theo giờ Việt Nam; `to` không vượt quá hôm nay. */
export const PRESETS = [
  { value: '7D', label: tx("7 ngày"), range: (today) => ({ from: addDays(today, -6), to: today }) },
  { value: '30D', label: tx("30 ngày"), range: (today) => ({ from: addDays(today, -29), to: today }) },
  { value: 'THIS_MONTH', label: tx("Tháng này"), range: (today) => ({ from: `${monthOf(today)}-01`, to: today }) },
  {
    value: 'LAST_MONTH',
    label: tx("Tháng trước"),
    range: (today) => ({ from: shiftMonth(today, -1), to: addDays(`${monthOf(today)}-01`, -1) }),
  },
];

export const presetRange = (value, today = todayKey()) => PRESETS.find((p) => p.value === value).range(today);

/** Mức thay đổi so với kỳ trước, làm tròn %; null khi kỳ trước bằng 0 (không tính được phần trăm). */
export function changePercent(current, previous) {
  if (!previous) return null;
  return Math.round(((current - previous) / previous) * 100);
}
