import React from 'react';
import { Link } from 'react-router-dom';
import { usePlan, UNLIMITED, hasRoom, FEATURE_LABEL } from '@/features/subscription/planMeta';
import { cn } from '@/utils/cn';
import { tx } from '@/i18n';

/**
 * Dòng nhỏ báo hạn mức theo gói, vd "Đã dùng 2/3 lượt AI tháng này · Nâng cấp".
 * Ẩn khi không giới hạn hoặc người xem không có gói (khách, admin).
 */
export default function PlanQuotaHint({ feature, className }) {
  const { plan } = usePlan();
  const limit = plan?.limits?.[feature];
  if (!plan || limit === undefined || limit === UNLIMITED) return null;
  const used = plan.usage?.[feature] || 0;
  const full = !hasRoom(plan, feature);
  const pricing = plan.role === 'EMPLOYER' ? '/pricing?for=employer' : '/pricing';
  return (
    <p className={cn('text-xs', full ? 'text-rose-600' : 'text-slate-500', className)}>
      {FEATURE_LABEL[feature]}: <b>{used}/{limit}</b>
      {' · '}
      <Link to={pricing} className="font-semibold text-brand-600 hover:underline">
        {full ? tx('Nâng cấp để dùng thêm') : tx('Nâng cấp')}
      </Link>
    </p>
  );
}
