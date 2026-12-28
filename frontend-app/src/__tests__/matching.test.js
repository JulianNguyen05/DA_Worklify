import { describe, expect, it } from 'vitest';
import { explanationText, getMatchLevel } from '@/components/shared/MatchScore';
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

describe('explanationText', () => {
  const vi = 'Mức độ phù hợp trung bình (63.4/100). CV đáp ứng 5/10 yêu cầu kỹ năng của JD. Còn thiếu: Kubernetes, AWS và 2 kỹ năng khác. Kinh nghiệm 5.4 năm, đạt yêu cầu tối thiểu 3 năm.';

  it('đổi câu giải thích của backend-ml sang tiếng Anh, tiếng Việt thì giữ nguyên', () => {
    expect(explanationText(vi, 'en')).toBe('Fair match (63.4/100). The CV meets 5 of 10 skill requirements. Missing: Kubernetes, AWS and 2 more. 5.4 years of experience, meeting the 3-year minimum.');
    expect(explanationText(vi, 'vi')).toBe(vi);
  });
});
