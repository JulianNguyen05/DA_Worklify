import { describe, expect, it } from 'vitest';
import { goalPath, nearJobs, projectedScore, searchJobs, suggestSkills, summarize } from '@/features/matching/skillMap';

const req = (skills, met = false) => ({ skills: [].concat(skills), met });
const job = (id, baseScore, pointsPerRequirement, requirements) => ({
  id,
  match: { baseScore, pointsPerRequirement, requirements, score: baseScore + pointsPerRequirement * requirements.filter((r) => r.met).length },
});
const learn = (...skills) => new Set(skills);

// Hồ sơ biết Java: tin 1 = 65, tin 2 = 60, tin 3 = 50; tin 4 (kế toán) = 10
const JOBS = [
  job(1, 45, 20, [req('Java', true), req('Docker')]),
  job(2, 40, 20, [req('Java', true), req(['MySQL', 'PostgreSQL'])]),
  job(3, 40, 10, [req('Java', true), req('Docker'), req('Kubernetes'), req('MySQL')]),
  job(4, 10, 20, [req('Excel'), req('Docker')]),
];

describe('projectedScore', () => {
  it('cộng điểm theo số yêu cầu đạt thêm', () => {
    expect(projectedScore(JOBS[0], learn())).toBe(65);
    expect(projectedScore(JOBS[0], learn('Docker'))).toBe(85);
    expect(projectedScore(JOBS[0], learn('Excel'))).toBe(65);
  });

  it('yêu cầu "A hoặc B" chỉ cộng một lần, không vượt 100', () => {
    expect(projectedScore(JOBS[1], learn('PostgreSQL'))).toBe(80);
    expect(projectedScore(JOBS[1], learn('MySQL', 'PostgreSQL'))).toBe(80);
    expect(projectedScore(job(9, 90, 20, [req('Go')]), learn('Go'))).toBe(100);
  });

  it('không học gì thì giữ nguyên điểm backend, không tự tính lại', () => {
    const rounded = { id: 5, match: { score: 51.3, baseScore: 31.2499, pointsPerRequirement: 20, requirements: [req('Java', true)] } };
    expect(projectedScore(rounded, learn('Docker'))).toBe(51.3);
  });
});

describe('suggestSkills', () => {
  it('xếp kỹ năng mở thêm nhiều việc phù hợp cao trước, bỏ qua tin xa hồ sơ', () => {
    const result = suggestSkills(JOBS, learn());
    expect(result.map((s) => s.skill)).toEqual(['Docker', 'MySQL', 'PostgreSQL', 'Kubernetes']);
    expect(result[0]).toMatchObject({ jobCount: 2, newHigh: 1, averageGain: 15 });
    expect(result.some((s) => s.skill === 'Excel')).toBe(false);
  });

  it('tính lợi ích trên các kỹ năng đang chọn', () => {
    const result = suggestSkills(JOBS, learn('PostgreSQL', 'Docker'));
    expect(result.map((s) => s.skill)).toEqual(['Kubernetes', 'MySQL']);
    expect(result[1]).toMatchObject({ jobCount: 1 }); // tin 2 đã đạt nhờ PostgreSQL
  });
});

it('làm marketing mà mọi tin đều là IT: không khuyên học kỹ năng IT, nhưng vẫn xem được lộ trình tới tin tự chọn', () => {
  const far = [job(1, 15, 10, [req('Java'), req('Docker')]), job(2, 15, 10, [req('Docker'), req('AWS')]), job(3, 38, 10, [req('ReactJS')])];
  expect(nearJobs(far)).toEqual([]);
  expect(suggestSkills(far, learn())).toEqual([]);
  expect(suggestSkills(far, learn('ReactJS'))).toEqual([]);
  expect(summarize(far, learn())).toMatchObject({ nearCount: 0, nearAverage: 0 });
  expect(goalPath(far[0], far).steps.map((s) => [s.skill, s.otherJobs])).toEqual([['Java', 0], ['Docker', 1]]);
});

it('chỉ có một tin gần thì chỉ gợi ý theo tin đó', () => {
  const few = [job(1, 50, 10, [req('Power BI')]), job(2, 25, 10, [req('CRM')])];
  expect(suggestSkills(few, learn()).map((s) => s.skill)).toEqual(['Power BI']);
});

it('summarize đếm tin theo mức và điểm trung bình của tin gần hồ sơ', () => {
  expect(summarize(JOBS, learn())).toEqual({ high: 0, medium: 3, nearCount: 3, nearAverage: 58.3 });
  expect(summarize(JOBS, learn('Docker'))).toEqual({ high: 1, medium: 2, nearCount: 3, nearAverage: 68.3 });
  expect(summarize([], learn())).toMatchObject({ high: 0, nearAverage: 0 });
});

it('goalPath học trước kỹ năng nhiều tin khác cũng cần, điểm tăng dần', () => {
  const path = goalPath(JOBS[2], JOBS);
  expect(path.steps.map((s) => [s.skill, s.otherJobs, s.scoreAfter])).toEqual([['Docker', 1, 60], ['MySQL', 1, 70], ['Kubernetes', 0, 80]]);
  expect([path.startScore, path.finalScore]).toEqual([50, 80]);

  const alternative = goalPath(JOBS[1], JOBS);
  expect(alternative.steps[0]).toMatchObject({ skill: 'MySQL', alternatives: ['PostgreSQL'] });
});

describe('searchJobs', () => {
  const list = [
    { ...JOBS[0], title: 'Kỹ sư Java', companyName: 'Sao Mai', location: 'Đà Nẵng' },
    { ...JOBS[3], title: 'Kế toán', companyName: 'An Phát', location: 'Hà Nội' },
  ];
  const ids = (query) => searchJobs(list, query).map((j) => j.id);

  it('tìm không dấu trong tên tin, công ty, nơi làm và kỹ năng', () => {
    expect(ids('ke toan')).toEqual([4]);
    expect(ids('ĐÀ NẴNG')).toEqual([1]);
    expect(ids('excel an phat')).toEqual([4]);
    expect(ids('docker')).toEqual([1, 4]);
    expect(ids('ke toan sao mai')).toEqual([]);
    expect(ids('  ')).toEqual([1, 4]);
  });
});
