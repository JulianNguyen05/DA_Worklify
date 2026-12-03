import { describe, expect, it } from 'vitest';
import { getMatchLevel } from '@/components/shared/MatchScore';
import { getMatchingErrorMessage } from '@/features/matching/matchingService';

describe('getMatchLevel', () => {
  it.each([
    [100, 'Phù hợp cao'], [75, 'Phù hợp cao'],
    [74.9, 'Phù hợp trung bình'], [50, 'Phù hợp trung bình'],
    [49.9, 'Phù hợp thấp'], [0, 'Phù hợp thấp'],
  ])('điểm %s -> %s', (score, label) => {
    expect(getMatchLevel(score).label).toBe(label);
  });
});

describe('getMatchingErrorMessage', () => {
  it('lấy thông báo tiếng Việt từ ApiResponse của backend', () => {
    const error = { response: { status: 503, data: { message: 'Dịch vụ AI đang tắt' } } };
    expect(getMatchingErrorMessage(error)).toBe('Dịch vụ AI đang tắt');
  });

  it('có thông báo mặc định khi mất kết nối', () => {
    expect(getMatchingErrorMessage(new Error('Network Error'))).toMatch(/thử lại sau/);
  });
});
