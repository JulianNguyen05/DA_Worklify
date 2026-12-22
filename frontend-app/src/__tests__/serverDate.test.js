import { describe, expect, it } from 'vitest';
import { isPast, parseServerDate } from '@/utils/serverDate';
import { companyInitial, addressCity } from '@/components/company/companyMeta';

describe('parseServerDate', () => {
  it('chuỗi không múi giờ được hiểu là giờ Việt Nam, không theo múi giờ máy', () => {
    expect(parseServerDate('2026-12-22T23:59:00').toISOString()).toBe('2026-12-22T16:59:00.000Z');
    expect(parseServerDate('2026-12-22').toISOString()).toBe('2026-12-21T17:00:00.000Z');
  });

  it('giữ nguyên chuỗi đã có múi giờ', () => {
    expect(parseServerDate('2026-12-22T10:00:00Z').toISOString()).toBe('2026-12-22T10:00:00.000Z');
    expect(parseServerDate('2026-12-22T10:00:00+09:00').toISOString()).toBe('2026-12-22T01:00:00.000Z');
  });

  it('giá trị trống hoặc hỏng trả null', () => {
    expect(parseServerDate(null)).toBeNull();
    expect(parseServerDate('abc')).toBeNull();
  });

  it('isPast so theo thời điểm thật', () => {
    const now = new Date('2026-12-22T17:00:00Z'); // 00:00 ngày 23/12 giờ Việt Nam
    expect(isPast('2026-12-22T23:59:00', now)).toBe(true);
    expect(isPast('2026-12-23T00:30:00', now)).toBe(false);
    expect(isPast(null, now)).toBe(false);
  });
});

describe('companyMeta', () => {
  it('chữ cái đại diện bỏ tiền tố loại hình doanh nghiệp', () => {
    expect(companyInitial('Công ty Cổ phần FinNova')).toBe('F');
    expect(companyInitial('CÔNG TY TNHH Sao Mai')).toBe('S');
    expect(companyInitial('Tập đoàn Xanh')).toBe('X');
    expect(companyInitial('Công ty')).toBe('C');
    expect(companyInitial('')).toBe('?');
  });

  it('lấy tỉnh/thành ở cuối địa chỉ', () => {
    expect(addressCity('12 Lê Lợi, Quận 1, Hồ Chí Minh')).toBe('Hồ Chí Minh');
    expect(addressCity('Hà Nội')).toBe('Hà Nội');
    expect(addressCity('')).toBe('');
  });
});
