/**
 * Đồng hồ chấm điểm ở trang chủ (khách chưa đăng nhập): 100 vạch là thang điểm 0–100, 5 cung ngoài là kỹ năng tin cần.
 * Trạng thái vẽ tính thẳng từ vị trí cuộn `p` (0 = đầu trang, 1–4 = bốn bước), nên cuộn lên hay xuống đều ra đúng hình.
 * Số liệu là ví dụ minh hoạ, trang có ghi rõ.
 */
export const SKILLS = [
  { name: 'Java', known: true },
  { name: 'Spring Boot', known: true },
  { name: 'MySQL', known: true },
  { name: 'Docker', known: false },
  { name: 'Kubernetes', known: false },
];
export const SCORE_NOW = 58;
export const POINTS_PER_SKILL = 13;
export const LAST_STEP = 4;

// Các ví dụ chạy lần lượt khi đang ở đầu trang
export const EXAMPLES = [
  { title: 'Java Backend Developer', score: 86 },
  { title: 'Data Analyst', score: 64 },
  { title: 'Marketing Executive', score: 23 },
];

const clamp01 = (n) => Math.min(1, Math.max(0, n));
/** Chạy êm từ 0 tới 1 khi p đi từ a tới b. */
const ramp = (p, a, b) => {
  const t = clamp01((p - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export function dialState(p, heroScore) {
  const example = 1 - ramp(p, 0.1, 0.45);
  const known = ramp(p, 1.1, 1.5);
  // Học lần lượt từng kỹ năng còn thiếu
  const learned = [ramp(p, 2.2, 2.5), ramp(p, 2.5, 2.8)];
  const score = ramp(p, 1.35, 1.85) * SCORE_NOW + (learned[0] + learned[1]) * POINTS_PER_SKILL;
  let missing = 0;
  return {
    example,
    score: heroScore * example + score,
    cv: ramp(p, 0.4, 0.9) * (1 - ramp(p, 1.15, 1.4)),
    number: Math.max(example, ramp(p, 1.35, 1.5) * (1 - ramp(p, 3.1, 3.35))),
    skillLabels: known,
    status: ramp(p, 3.3, 3.55),
    statusReached: ramp(p, 3.4, 3.9) * 4,
    rings: SKILLS.map((skill, i) => clamp01((heroScore / 100) * SKILLS.length - i) * example + (skill.known ? known : learned[missing++])),
  };
}

/** Vị trí cuộn theo số bước: tâm bước thứ i chạm `line` thì p = i, ở giữa thì nội suy. `centers` tăng dần. */
export function stepProgress(centers, line) {
  if (line <= centers[0]) return 0;
  for (let i = 1; i < centers.length; i += 1) {
    if (line < centers[i]) return i - 1 + (line - centers[i - 1]) / (centers[i] - centers[i - 1]);
  }
  return centers.length - 1;
}
