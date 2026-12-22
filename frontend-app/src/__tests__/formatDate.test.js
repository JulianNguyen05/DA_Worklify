import { describe, expect, it } from 'vitest';
import { formatDate, formatDateTime, formatDayMonth, formatTimeDayMonth } from '@/utils/formatDate';

describe('formatDate', () => {
  it('chuỗi LocalDateTime của backend hiển thị đúng giờ Việt Nam', () => {
    expect(formatDate('2026-12-22T23:59:00')).toBe('22/12/2026');
    expect(formatDateTime('2026-12-22T23:59:00')).toBe('23:59 22/12/2026');
    expect(formatDayMonth('2026-01-05T08:00:00')).toBe('05/01');
    expect(formatTimeDayMonth('2026-01-05T08:07:00')).toBe('08:07 05/01');
  });

  it('chuỗi có múi giờ được đổi sang giờ Việt Nam', () => {
    // 17:30 UTC = 00:30 ngày hôm sau ở Việt Nam
    expect(formatDateTime('2026-12-22T17:30:00Z')).toBe('00:30 23/12/2026');
  });

  it('nửa đêm hiển thị 00 chứ không phải 24', () => {
    expect(formatDateTime('2026-03-01T00:05:00')).toBe('00:05 01/03/2026');
  });

  it('chỉ có ngày và đối tượng Date', () => {
    expect(formatDate('2026-02-28')).toBe('28/02/2026');
    expect(formatDate(new Date('2026-02-28T10:00:00+07:00'))).toBe('28/02/2026');
  });

  it('giá trị trống hoặc hỏng trả về fallback', () => {
    expect(formatDate(null)).toBe('');
    expect(formatDate(undefined, '—')).toBe('—');
    expect(formatDateTime('không phải ngày', 'N/A')).toBe('N/A');
  });
});
