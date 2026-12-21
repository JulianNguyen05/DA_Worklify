import { getRole } from '@/features/auth/session';
import { useEffect, useState } from 'react';
import subscriptionService from './subscriptionService';
import { tx, locale } from '@/i18n';

export const UNLIMITED = -1;

// Tên tính năng hiển thị (khớp PlanFeature ở backend)
export const FEATURE_LABEL = {
  CV_LIMIT: tx('Số CV lưu được'),
  AI_ADVICE_PER_MONTH: tx('Lượt AI gợi ý sửa hồ sơ mỗi tháng'),
  PREMIUM_TEMPLATES: tx('Mẫu CV cao cấp (Hiện đại, Tối giản, Thanh lịch)'),
  OPEN_JOB_LIMIT: tx('Số tin tuyển dụng đang mở'),
  AI_RANKING: tx('AI xếp hạng hồ sơ ứng tuyển'),
  CANDIDATE_SEARCH: tx('Tìm kiếm ứng viên'),
  CHATBOT_PER_MONTH: tx('Câu hỏi chatbot mỗi tháng'),
  EMPLOYER_CHATBOT_PER_MONTH: tx('Câu hỏi chatbot mỗi tháng'),
};

export const FEATURES_BY_AUDIENCE = {
  CANDIDATE: ['CV_LIMIT', 'AI_ADVICE_PER_MONTH', 'PREMIUM_TEMPLATES', 'CHATBOT_PER_MONTH'],
  EMPLOYER: ['OPEN_JOB_LIMIT', 'AI_RANKING', 'CANDIDATE_SEARCH', 'EMPLOYER_CHATBOT_PER_MONTH'],
};

// Tính năng bật/tắt (0/1), còn lại là số lượng
export const TOGGLE_FEATURES = new Set(['PREMIUM_TEMPLATES', 'AI_RANKING', 'CANDIDATE_SEARCH']);

export const TIER_LABEL = { FREE: tx('Miễn phí'), PRO: 'Pro', PREMIUM: 'Premium' };

export const TIER_BADGE_CLASS = {
  FREE: 'bg-slate-100 text-slate-700 border-slate-200',
  PRO: 'bg-brand-50 text-brand-700 border-brand-200',
  PREMIUM: 'bg-amber-50 text-amber-700 border-amber-200',
};

export const formatVnd = (amount) =>
  `${new Intl.NumberFormat('vi-VN').format(amount || 0)}đ`;

export const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—';

/** Chuỗi mô tả hạn mức: "3", "Không giới hạn", "Có"/"Không". */
export const formatLimit = (feature, value) => {
  if (TOGGLE_FEATURES.has(feature)) return value ? tx('Có') : tx('Không');
  return value === UNLIMITED ? tx('Không giới hạn') : String(value);
};

export const hasFeature = (plan, feature) => Boolean(plan?.limits?.[feature]);

/** Còn chỗ cho thêm 1 mục? (limit -1 = không giới hạn) */
export const hasRoom = (plan, feature) => {
  const limit = plan?.limits?.[feature];
  if (limit === undefined || limit === UNLIMITED) return true;
  return (plan?.usage?.[feature] || 0) < limit;
};

// ---- Gói của người đang đăng nhập (cache dùng chung giữa các component) ----
export const PLAN_CHANGED_EVENT = 'worklify:plan-changed';
let cachedPromise = null;

const currentRole = () => getRole();

export const loadMyPlan = (force = false) => {
  const role = currentRole();
  if (role !== 'CANDIDATE' && role !== 'EMPLOYER') return Promise.resolve(null);
  if (!cachedPromise || force) {
    cachedPromise = subscriptionService.getMine()
      .then((res) => res.data)
      .catch(() => {
        cachedPromise = null;
        return null;
      });
  }
  return cachedPromise;
};

/** Gọi sau khi mua gói / tạo CV / đăng tin... để các chỗ đang hiển thị gói tải lại. */
export const notifyPlanChanged = () => {
  cachedPromise = null;
  window.dispatchEvent(new Event(PLAN_CHANGED_EVENT));
};

/** Hook: { plan, loading }. plan = null với khách/admin. */
export function usePlan() {
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    const load = (force) => loadMyPlan(force).then((p) => {
      if (alive) {
        setPlan(p);
        setLoading(false);
      }
    });
    load(false);
    const onChange = () => load(true);
    window.addEventListener(PLAN_CHANGED_EVENT, onChange);
    return () => {
      alive = false;
      window.removeEventListener(PLAN_CHANGED_EVENT, onChange);
    };
  }, []);
  return { plan, loading };
}
