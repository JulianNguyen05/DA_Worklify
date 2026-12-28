import { describe, expect, it } from 'vitest';
import { LAST_STEP, POINTS_PER_SKILL, SCORE_NOW, SKILLS, dialState, stepProgress } from '@/pages/public/HomePage/dialState';

describe('dialState', () => {
  it('đầu trang chỉ hiện điểm ví dụ', () => {
    const s = dialState(0, 86);
    expect(s).toMatchObject({ score: 86, example: 1, number: 1, cv: 0, skillLabels: 0, status: 0 });
  });

  it('mỗi bước dừng ở đúng hình: CV, điểm hiện tại, điểm sau khi học, trạng thái đơn', () => {
    expect(dialState(1, 86)).toMatchObject({ cv: 1, score: 0, number: 0 });
    const now = dialState(2, 86);
    expect(now.score).toBe(SCORE_NOW);
    expect(now.rings).toEqual(SKILLS.map((k) => (k.known ? 1 : 0)));
    const after = dialState(3, 86);
    expect(after.score).toBe(SCORE_NOW + 2 * POINTS_PER_SKILL);
    expect(after.rings).toEqual([1, 1, 1, 1, 1]);
    expect(dialState(LAST_STEP, 86)).toMatchObject({ status: 1, statusReached: 4, number: 0 });
  });

  it('điểm và cung kỹ năng luôn trong khoảng hợp lệ', () => {
    for (let p = 0; p <= LAST_STEP; p += 0.02) {
      const s = dialState(p, 86);
      expect(s.score).toBeGreaterThanOrEqual(0);
      expect(s.score).toBeLessThanOrEqual(100);
      s.rings.forEach((r) => { expect(r).toBeGreaterThanOrEqual(0); expect(r).toBeLessThanOrEqual(1); });
    }
  });
});

describe('stepProgress', () => {
  it('nội suy giữa tâm hai bước và chặn ở hai đầu', () => {
    const centers = [400, 1200, 1800];
    expect(stepProgress(centers, 100)).toBe(0);
    expect(stepProgress(centers, 800)).toBe(0.5);
    expect(stepProgress(centers, 1200)).toBe(1);
    expect(stepProgress(centers, 1500)).toBe(1.5);
    expect(stepProgress(centers, 5000)).toBe(2);
  });
});
