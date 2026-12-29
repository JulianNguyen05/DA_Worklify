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
  // Mỗi bó sợi mọc từ hồ sơ sang tin: 0 = chưa có gì (không vẽ), 1 = đã nối
  const links = SKILLS.map((_, i) => (i < KNOWN
    ? smooth(0.5 + i * 0.02, 0.57 + i * 0.02, p)
    : smooth(0.69 + (i - KNOWN) * 0.05, 0.76 + (i - KNOWN) * 0.05, p)));
  const known = links.slice(0, KNOWN).reduce((x, y) => x + y, 0) / KNOWN;
  const learned = links.slice(KNOWN).reduce((x, y) => x + y, 0);
  return {
    hero: 1 - smooth(0.05, 0.16, p),
    tight: 0.85 * smooth(0.04, 0.2, p),
    // Chùm sợi đầu trang rút dần vào giữa rồi biến mất, nhường chỗ cho các tấm thẻ
    rows: smooth(0.1, 0.25, p),
    profile: smooth(0.18, 0.27, p),
    // Kỹ năng đã có hiện dần trong hồ sơ; kỹ năng học thêm hiện ngay trước khi sợi nối đi
    own: SKILLS.map((_, i) => (i < KNOWN ? smooth(0.23 + i * 0.03, 0.28 + i * 0.03, p) : smooth(0.66 + (i - KNOWN) * 0.05, 0.7 + (i - KNOWN) * 0.05, p))),
    // Các tờ CV của bước 1 nhường chỗ cho tin tuyển dụng của bước 2
    sheets: smooth(0.25, 0.35, p) * (1 - smooth(0.43, 0.465, p)),
    job: smooth(0.465, 0.52, p),
    links,
    scoreShown: smooth(0.5, 0.54, p),
    score: Math.round(SCORE_NOW * known + POINTS_PER_SKILL * learned),
    step: p < 0.18 ? -1 : p < 0.45 ? 0 : p < 0.65 ? 1 : p < 0.86 ? 2 : 3,
  };
}

/** Chỗ dừng gần nhất. */
export const nearestStop = (p) => STOPS.reduce((best, stop) => (Math.abs(stop - p) < Math.abs(best - p) ? stop : best));
