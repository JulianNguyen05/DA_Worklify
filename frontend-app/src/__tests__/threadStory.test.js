import { describe, expect, it } from 'vitest';
import { KNOWN, POINTS_PER_SKILL, RIGHT_ROW, SCORE_NOW, SKILLS, STOPS, nearestStop, threadStory } from '@/pages/public/HomePage/threadStory';
import { VERTEX } from '@/components/common/Threads/threadShader';

describe('threadStory', () => {
  it('đầu trang chỉ có lời giới thiệu, chưa có điểm và nhãn', () => {
    expect(threadStory(0)).toMatchObject({ hero: 1, rows: 0, profile: 0, sheets: 0, job: 0, score: 0, scoreShown: 0, step: -1 });
  });

  it('mỗi chỗ dừng đúng một bước: hồ sơ, điểm hiện tại, điểm sau khi học, ứng tuyển', () => {
    const [, profile, now, learned, last] = STOPS.map(threadStory);
    expect(profile).toMatchObject({ step: 0, rows: 1, profile: 1, sheets: 1, job: 0, score: 0 });
    expect(now).toMatchObject({ step: 1, sheets: 0, job: 1, score: SCORE_NOW });
    expect(now.links.slice(KNOWN)).toEqual([0, 0]);
    expect(learned.step).toBe(2);
    expect(last).toMatchObject({ step: 3, score: SCORE_NOW + 2 * POINTS_PER_SKILL });
    last.links.forEach((d) => expect(d).toBeCloseTo(1));
  });

  it('điểm không giảm khi cuộn xuống và luôn trong 0–100', () => {
    let before = 0;
    for (let p = 0; p <= 1; p += 0.01) {
      const { score, links } = threadStory(p);
      expect(score).toBeGreaterThanOrEqual(before);
      expect(score).toBeLessThanOrEqual(100);
      links.forEach((l) => { expect(l).toBeGreaterThanOrEqual(0); expect(l).toBeLessThanOrEqual(1.0001); });
      before = score;
    }
  });

  it('không có đoạn sợi mọc dở ở các chỗ dừng', () => {
    STOPS.slice(1).forEach((stop) => threadStory(stop).links.forEach((l) => expect([0, 1]).toContain(Number(l.toFixed(3)))));
  });

  it('nhãn và sợi nối cùng một cặp hàng', () => {
    expect([...RIGHT_ROW].sort()).toEqual([0, 1, 2, 3, 4]);
    expect(RIGHT_ROW).toHaveLength(SKILLS.length);
    expect(VERTEX.match(/RIGHT\[5\] = float\[5\]\((.*?)\)/)[1].split(',').map(Number)).toEqual(RIGHT_ROW);
  });

  it('nearestStop chọn chỗ dừng gần nhất', () => {
    expect(nearestStop(0.1)).toBe(0);
    expect(nearestStop(0.6)).toBe(0.62);
    expect(nearestStop(0.95)).toBe(1);
  });
});
