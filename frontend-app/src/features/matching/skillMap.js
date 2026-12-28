/**
 * Tính toán của trang Bản đồ kỹ năng. Backend trả điểm từng tin đã tách phần kỹ năng:
 *   điểm = baseScore + pointsPerRequirement × số yêu cầu đã đạt
 * nên "học thêm kỹ năng X thì điểm bao nhiêu" tính ngay ở đây, không phải gọi AI lại.
 * Tên kỹ năng lấy từ cùng một danh mục (cùng cách viết ở mọi tin) nên so sánh trực tiếp được.
 */

// Khớp ngưỡng của getMatchLevel (components/shared/MatchScore)
export const HIGH_SCORE = 75;
export const MEDIUM_SCORE = 50;

// Gợi ý kỹ năng chỉ dựa trên các tin gần với hồ sơ: kế toán không nên được khuyên học Docker vì có nhiều tin IT
const NEAR_SCORE = 40;

const isMet = (requirement, learned) => requirement.met || requirement.skills.some((s) => learned.has(s));

/** Điểm của một tin nếu có thêm các kỹ năng trong `learned` (Set tên kỹ năng). */
export function projectedScore(job, learned) {
  const { score, baseScore, pointsPerRequirement, requirements } = job.match;
  if (!requirements.some((r) => !r.met && isMet(r, learned))) return score; // giữ đúng điểm ở trang chi tiết tin
  const met = requirements.filter((r) => isMet(r, learned)).length;
  return Math.min(100, Math.round((baseScore + pointsPerRequirement * met) * 10) / 10);
}

/** Các yêu cầu còn thiếu của một tin, tính cả kỹ năng đang thử. */
export const missingRequirements = (job, learned) => job.match.requirements.filter((r) => !isMet(r, learned));

/**
 * Tin gần với hồ sơ hiện tại. Có thể rỗng (làm marketing mà mọi tin đều là IT): khi đó không gợi ý gì, thay vì khuyên học
 * theo nghề khác. Muốn chuyển nghề thì tự chọn tin mục tiêu (goalPath).
 */
export const nearJobs = (jobs) => jobs.filter((j) => j.match.score >= NEAR_SCORE);

const plain = (text) => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();

/** Lọc tin theo chữ gõ vào (không cần dấu): mọi từ phải có trong tên tin, công ty, nơi làm hoặc kỹ năng tin cần. */
export function searchJobs(jobs, query) {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return jobs;
  return jobs.filter((j) => {
    const text = plain([j.title, j.companyName, j.location, ...j.match.requirements.flatMap((r) => r.skills)].join(' '));
    return words.every((w) => text.includes(w));
  });
}

export function summarize(jobs, learned) {
  const scores = jobs.map((j) => projectedScore(j, learned));
  const near = nearJobs(jobs);
  const total = near.reduce((sum, j) => sum + projectedScore(j, learned), 0);
  return {
    high: scores.filter((s) => s >= HIGH_SCORE).length,
    medium: scores.filter((s) => s >= MEDIUM_SCORE && s < HIGH_SCORE).length,
    nearCount: near.length,
    nearAverage: near.length ? Math.round((total / near.length) * 10) / 10 : 0,
  };
}

/**
 * Kỹ năng nên học, lợi ích lớn trước. Lợi ích tính thêm trên các kỹ năng đang chọn, nên chọn một kỹ năng xong
 * thì thứ tự các kỹ năng còn lại đổi theo.
 * Mỗi mục: { skill, jobCount (tin gần hồ sơ đang cần), newHigh, newMedium (tin vượt mốc), averageGain (điểm/tin cần) }
 */
export function suggestSkills(jobs, learned) {
  const near = nearJobs(jobs);
  const skills = new Set(near.flatMap((j) => missingRequirements(j, learned).flatMap((r) => r.skills)));
  return [...skills]
    .map((skill) => {
      const withSkill = new Set([...learned, skill]);
      const result = { skill, jobCount: 0, newHigh: 0, newMedium: 0, averageGain: 0 };
      let gain = 0;
      for (const job of near) {
        const before = projectedScore(job, learned);
        const after = projectedScore(job, withSkill);
        if (after <= before) continue;
        result.jobCount += 1;
        gain += after - before;
        if (before < HIGH_SCORE && after >= HIGH_SCORE) result.newHigh += 1;
        if (before < MEDIUM_SCORE && after >= MEDIUM_SCORE) result.newMedium += 1;
      }
      result.averageGain = result.jobCount ? Math.round((gain / result.jobCount) * 10) / 10 : 0;
      return { ...result, totalGain: gain };
    })
    .filter((s) => s.jobCount > 0)
    .sort((a, b) => b.newHigh - a.newHigh || b.totalGain - a.totalGain || b.newMedium - a.newMedium || a.skill.localeCompare(b.skill));
}

/**
 * Lộ trình tới một công việc mục tiêu: kỹ năng còn thiếu theo hồ sơ hiện tại, cái nhiều tin khác cũng cần học trước.
 * Yêu cầu "A hoặc B" chọn kỹ năng nhiều tin cần hơn, kỹ năng còn lại nằm ở `alternatives`.
 */
export function goalPath(goal, jobs) {
  const none = new Set();
  const near = nearJobs(jobs);
  // Chuyển nghề (chưa có tin nào gần hồ sơ): đếm trên mọi tin, nhưng giữ thứ tự của tin vì kỹ năng chính thường nêu trước
  const others = (near.length ? near : jobs).filter((j) => j.id !== goal.id);
  const demand = (skill) => others.filter((j) => missingRequirements(j, none).some((r) => r.skills.includes(skill))).length;

  const steps = missingRequirements(goal, none)
    .map((r) => {
      const [skill, ...alternatives] = [...r.skills].sort((a, b) => demand(b) - demand(a));
      return { skill, alternatives, otherJobs: demand(skill) };
    })
    .sort((a, b) => (near.length ? b.otherJobs - a.otherJobs : 0));

  const learned = new Set();
  for (const step of steps) {
    learned.add(step.skill);
    step.scoreAfter = projectedScore(goal, learned);
  }
  return { steps, startScore: goal.match.score, finalScore: projectedScore(goal, learned) };
}
