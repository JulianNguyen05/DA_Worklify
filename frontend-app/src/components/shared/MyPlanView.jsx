import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Crown, Receipt } from 'lucide-react';
import subscriptionService from '@/features/subscription/subscriptionService';
import {
  FEATURES_BY_AUDIENCE, FEATURE_LABEL, TOGGLE_FEATURES, TIER_BADGE_CLASS, TIER_LABEL, UNLIMITED,
  formatDate, formatLimit, formatVnd, usePlan,
} from '@/features/subscription/planMeta';
import PageHeader from '@/components/common/PageHeader';
import { buttonClasses } from '@/components/common/Button';
import { Skeleton } from '@/components/common/Spinner';
import { cn } from '@/utils/cn';
import { tx } from '@/i18n';

const STATUS_LABEL = {
  PENDING: { text: tx('Chờ thanh toán'), cls: 'bg-amber-50 text-amber-700' },
  PAID: { text: tx('Đã thanh toán'), cls: 'bg-emerald-50 text-emerald-700' },
  CANCELLED: { text: tx('Đã huỷ'), cls: 'bg-slate-100 text-slate-600' },
};

function UsageRow({ feature, limit, used }) {
  if (TOGGLE_FEATURES.has(feature)) {
    return (
      <div className="flex items-center justify-between py-3 text-sm">
        <span className="text-slate-700">{FEATURE_LABEL[feature]}</span>
        <span className={cn('font-semibold', limit ? 'text-emerald-600' : 'text-slate-400')}>{formatLimit(feature, limit)}</span>
      </div>
    );
  }
  const unlimited = limit === UNLIMITED;
  const pct = unlimited || !limit ? 0 : Math.min(100, Math.round(((used || 0) / limit) * 100));
  return (
    <div className="py-3 text-sm">
      <div className="flex items-center justify-between">
        <span className="text-slate-700">{FEATURE_LABEL[feature]}</span>
        <span className="font-semibold text-slate-900">
          {used ?? 0} / {unlimited ? '∞' : limit}
        </span>
      </div>
      {!unlimited && (
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
          <div className={cn('h-full bar-in rounded-full', pct >= 100 ? 'bg-rose-500' : 'bg-brand-500')} style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  );
}

/** Trang "Gói dịch vụ" của ứng viên / nhà tuyển dụng: gói hiện tại, mức đã dùng, lịch sử thanh toán. */
export default function MyPlanView() {
  const { plan, loading } = usePlan();
  const [transactions, setTransactions] = useState([]);

  useEffect(() => {
    subscriptionService.getMyTransactions()
      .then((res) => setTransactions(res.data || []))
      .catch(() => setTransactions([]));
  }, []);

  const pricingPath = plan?.role === 'EMPLOYER' ? '/pricing?for=employer' : '/pricing';
  const daysLeft = plan?.expiresAt
    ? Math.max(0, Math.ceil((new Date(plan.expiresAt) - new Date()) / 86400000))
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        overlap
        title={tx('Gói dịch vụ')}
        description={tx('Gói đang dùng, hạn mức và lịch sử thanh toán của bạn.')}
        actions={<Link to={pricingPath} className={buttonClasses()}><Crown className="h-4 w-4" /> {tx('Nâng cấp / Gia hạn')}</Link>}
      />

      {loading || !plan ? (
        <Skeleton className="h-56 rounded-xl" />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="card p-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{tx('Gói hiện tại')}</p>
            <span className={cn('mt-3 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-bold', TIER_BADGE_CLASS[plan.tier])}>
              {plan.tier === 'PREMIUM' && <Crown className="h-4 w-4" />}
              {TIER_LABEL[plan.tier]}
            </span>
            {plan.expiresAt ? (
              <p className="mt-4 text-sm text-slate-600">
                {tx('Hết hạn ngày {{date}}', { date: formatDate(plan.expiresAt) })}
                <span className="block text-xs text-slate-400">{tx('Còn {{n}} ngày, sau đó tự về gói Miễn phí.', { n: daysLeft })}</span>
              </p>
            ) : (
              <p className="mt-4 text-sm text-slate-600">{tx('Bạn đang dùng gói Miễn phí.')}</p>
            )}
          </div>

          <div className="card p-6 lg:col-span-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{tx('Hạn mức & mức đã dùng')}</p>
            <div className="mt-2 divide-y divide-slate-100">
              {(FEATURES_BY_AUDIENCE[plan.role] || []).map((f) => (
                <UsageRow key={f} feature={f} limit={plan.limits?.[f]} used={plan.usage?.[f]} />
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="card overflow-x-auto">
        <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-4">
          <Receipt className="h-4 w-4 text-slate-400" />
          <h2 className="font-semibold text-slate-900">{tx('Lịch sử thanh toán')}</h2>
        </div>
        {transactions.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-slate-500">{tx('Chưa có giao dịch nào.')}</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50/70 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3">{tx('Mã đơn')}</th>
                <th className="px-5 py-3">{tx('Gói')}</th>
                <th className="px-5 py-3">{tx('Số tiền')}</th>
                <th className="px-5 py-3">{tx('Ngày tạo')}</th>
                <th className="px-5 py-3">{tx('Trạng thái')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {transactions.map((t) => (
                <tr key={t.id}>
                  <td className="px-5 py-3 font-medium text-slate-900">
                    {t.status === 'PENDING' ? <Link to={`/checkout/${t.id}`} className="text-brand-600 hover:underline">#{t.id}</Link> : `#${t.id}`}
                  </td>
                  <td className="px-5 py-3">{TIER_LABEL[t.tier]} · {tx('{{n}} tháng', { n: t.months })}</td>
                  <td className="px-5 py-3 tabular-nums">{formatVnd(t.amount)}</td>
                  <td className="px-5 py-3 text-slate-500">{formatDate(t.createdAt)}</td>
                  <td className="px-5 py-3">
                    <span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold', STATUS_LABEL[t.status]?.cls)}>
                      {STATUS_LABEL[t.status]?.text || t.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
