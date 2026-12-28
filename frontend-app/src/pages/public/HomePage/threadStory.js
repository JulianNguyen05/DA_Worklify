// Câu chuyện của trang chủ khách, tính thẳng từ vị trí cuộn p = 0..1 (hàm thuần, có test).
const clamp01 = (n) => Math.min(1, Math.max(0, n));
const smooth = (from, to, p) => { const t = clamp01((p - from) / (to - from)); return t * t * (3 - 2 * t); };

/** Hàng bên trái: kỹ năng trong hồ sơ; hai kỹ năng cuối chưa có, học rồi mới hiện. */
export const SKILLS = ['Java', 'Spring Boot', 'MySQL', 'Docker', 'Redis'];
export const KNOWN = 3;
/** Kỹ năng thứ i nối tới hàng RIGHT_ROW[i] của tin (phải khớp RIGHT trong threadShader.js). */
export const RIGHT_ROW = [1, 3, 0, 2, 4];
export const SCORE_NOW = 62;
export const POINTS_PER_SKILL = 12;
/** Chỗ dừng của từng cảnh khi người dùng tắt chuyển động: đầu trang rồi 4 bước. */
export const STOPS = [0, 0.42, 0.62, 0.82, 1];

export function threadStory(p) {
  const links = SKILLS.map((_, i) => (i < KNOWN
    ? 0.1 + 0.9 * smooth(0.46 + i * 0.03, 0.55 + i * 0.03, p)
    : 0.34 + 0.66 * smooth(0.67 + (i - KNOWN) * 0.06, 0.76 + (i - KNOWN) * 0.06, p)));
  const done = links.map((link, i) => clamp01((link - (i < KNOWN ? 0.1 : 0.34)) / (i < KNOWN ? 0.9 : 0.66)));
  const known = done.slice(0, KNOWN).reduce((a, b) => a + b, 0) / KNOWN;
  const learned = done.slice(KNOWN).reduce((a, b) => a + b, 0);
  return {
    hero: 1 - smooth(0.05, 0.16, p),
    tight: 0.85 * smooth(0.04, 0.2, p),
    rows: smooth(0.2, 0.38, p),
    labels: smooth(0.33, 0.4, p),
    links,
    done,
    scoreShown: smooth(0.46, 0.5, p),
    score: Math.round(SCORE_NOW * known + POINTS_PER_SKILL * learned),
    step: p < 0.24 ? -1 : p < 0.45 ? 0 : p < 0.65 ? 1 : p < 0.86 ? 2 : 3,
  };
}

/** Chỗ dừng gần nhất. */
export const nearestStop = (p) => STOPS.reduce((best, stop) => (Math.abs(stop - p) < Math.abs(best - p) ? stop : best));
