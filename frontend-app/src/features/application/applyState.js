/**
 * Trạng thái nút "Ứng tuyển" của một tin, tính từ các đơn của ứng viên (khớp JobApplicationServiceImpl.applyJob):
 * - đơn gần nhất còn đang xử lý (PENDING → ACCEPTED) → 'applied'
 * - đơn gần nhất đã rút / bị từ chối → được nộp lại ('reapply'), trừ khi đã nộp đủ MAX_ATTEMPTS_PER_JOB lần ('maxed')
 * - chưa nộp → 'none'
 */
export const MAX_ATTEMPTS_PER_JOB = 3;
const REAPPLY_STATUSES = ['WITHDRAWN', 'REJECTED'];

export function applyStateForJob(applications, jobId) {
  const mine = (applications || []).filter((a) => Number(a.jobId) === Number(jobId));
  if (mine.length === 0) return { state: 'none', attempts: 0, latest: null };
  const latest = mine.reduce((best, a) => {
    const rank = (x) => [x.attemptNo || 1, x.id || 0];
    const [ba, bi] = rank(best);
    const [aa, ai] = rank(a);
    return aa > ba || (aa === ba && ai > bi) ? a : best;
  });
  const attempts = mine.length;
  if (!REAPPLY_STATUSES.includes(latest.status)) return { state: 'applied', attempts, latest };
  if (attempts >= MAX_ATTEMPTS_PER_JOB) return { state: 'maxed', attempts, latest };
  return { state: 'reapply', attempts, latest };
}
