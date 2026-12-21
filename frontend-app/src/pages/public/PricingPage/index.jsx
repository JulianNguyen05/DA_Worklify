import { getRole } from '@/features/auth/session';
import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Check, X, Crown, Sparkles } from 'lucide-react';
import subscriptionService from '@/features/subscription/subscriptionService';
import {
  FEATURES_BY_AUDIENCE, FEATURE_LABEL, TOGGLE_FEATURES, formatLimit, formatVnd, usePlan, TIER_LABEL,
} from '@/features/subscription/planMeta';
import Button from '@/components/common/Button';
import Tabs from '@/components/common/Tabs';
import { Skeleton } from '@/components/common/Spinner';
import { cn } from '@/utils/cn';
import { tx } from '@/i18n';

const TIER_ORDER = ['FREE', 'PRO', 'PREMIUM'];
const MONTH_OPTIONS = [
  { value: 1, label: tx('1 tháng') },
  { value: 3, label: tx('3 tháng (-10%)') },
  { value: 12, label: tx('12 tháng (-20%)') },
];

// Bảng giá công khai. Đăng nhập rồi thì nút "Nâng cấp" tạo đơn và chuyển sang trang thanh toán (giả lập).
export default function PricingPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const role = getRole();
  const isBuyer = role === 'CANDIDATE' || role === 'EMPLOYER';

  const [audience, setAudience] = useState(
    params.get('for') === 'employer' || role === 'EMPLOYER' ? 'EMPLOYER' : 'CANDIDATE',
  );
  const [months, setMonths] = useState(1);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [buying, setBuying] = useState(null);
  const { plan: myPlan } = usePlan();

  useEffect(() => {
    let alive = true;
    setLoading(true);
    subscriptionService.getPlans(audience)
      .then((res) => alive && setPlans(res.data || []))
      .catch(() => alive && toast.error(tx('Không tải được bảng giá.')))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [audience]);

  const changeAudience = (value) => {
    setAudience(value);
    setParams(value === 'EMPLOYER' ? { for: 'employer' } : {}, { replace: true });
  };

  const currentTier = isBuyer && role === audience ? (myPlan?.tier || 'FREE') : null;

  const handleBuy = async (tier) => {
    if (!isBuyer) {
      navigate('/auth/login');
      return;
    }
    setBuying(tier);
    try {
      const res = await subscriptionService.checkout(tier, months);
      navigate(`/checkout/${res.data.id}`);
    } catch (error) {
      toast.error(error.response?.data?.message || tx('Không tạo được đơn thanh toán.'));
    } finally {
      setBuying(null);
    }
  };

  const features = FEATURES_BY_AUDIENCE[audience];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-sm font-semibold uppercase tracking-wider text-brand-600">{tx('Bảng giá')}</p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900 sm:text-4xl">{tx('Chọn gói phù hợp với bạn')}</h1>
        <p className="mt-3 text-slate-600">
          {tx('Bắt đầu miễn phí, nâng cấp khi cần thêm CV, lượt AI hay tin tuyển dụng. Gói tự về Miễn phí khi hết hạn.')}
        </p>
      </div>

      <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
        <Tabs
          variant="pills"
          value={audience}
          onChange={changeAudience}
          items={[
            { value: 'CANDIDATE', label: tx('Ứng viên') },
            { value: 'EMPLOYER', label: tx('Nhà tuyển dụng') },
          ]}
        />
        <Tabs variant="pills" value={months} onChange={setMonths} items={MONTH_OPTIONS} />
      </div>

      {isBuyer && role !== audience && (
        <p className="mt-4 text-center text-sm text-slate-500">
          {tx('Bạn đang đăng nhập với vai trò khác nên chỉ xem được bảng giá này.')}
        </p>
      )}

      <div className="mt-10 grid gap-6 md:grid-cols-3">
        {loading
          ? TIER_ORDER.map((t) => <Skeleton key={t} className="h-96 rounded-2xl" />)
          : plans.map((plan) => {
            const highlighted = plan.tier === 'PRO';
            const isCurrent = currentTier === plan.tier;
            const isLower = currentTier && TIER_ORDER.indexOf(plan.tier) < TIER_ORDER.indexOf(currentTier);
            const canBuy = plan.tier !== 'FREE' && (!isBuyer || role === audience) && !isLower;
            const total = plan.prices?.[months] ?? 0;
            return (
              <div
                key={plan.tier}
                className={cn(
                  'relative flex flex-col rounded-2xl border bg-surface p-6 shadow-xs',
                  highlighted ? 'border-brand-500 ring-2 ring-brand-500/20' : 'border-slate-200',
                )}
              >
                {highlighted && (
                  <span className="absolute -top-3 left-6 inline-flex items-center gap-1 rounded-full bg-brand-600 px-3 py-1 text-xs font-semibold text-white">
                    <Sparkles className="h-3.5 w-3.5" /> {tx('Phổ biến')}
                  </span>
                )}
                <div className="flex items-center gap-2">
                  {plan.tier === 'PREMIUM' && <Crown className="h-5 w-5 text-amber-500" />}
                  <h2 className="text-lg font-bold text-slate-900">{TIER_LABEL[plan.tier] || plan.name}</h2>
                  {isCurrent && (
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                      {tx('Đang dùng')}
                    </span>
                  )}
                </div>
                <div className="mt-4">
                  <span className="text-3xl font-bold text-slate-900">{formatVnd(plan.monthlyPrice)}</span>
                  <span className="text-sm text-slate-500"> / {tx('tháng')}</span>
                </div>
                <p className="mt-1 h-5 text-xs text-slate-500">
                  {plan.tier !== 'FREE' && months > 1 && tx('Thanh toán {{total}} cho {{months}} tháng', { total: formatVnd(total), months })}
                </p>

                <ul className="mt-6 flex-1 space-y-3 text-sm">
                  {features.map((f) => {
                    const value = plan.limits?.[f];
                    const off = TOGGLE_FEATURES.has(f) && !value;
                    return (
                      <li key={f} className={cn('flex items-start gap-2', off ? 'text-slate-400' : 'text-slate-700')}>
                        {off
                          ? <X className="mt-0.5 h-4 w-4 shrink-0" />
                          : <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />}
                        <span>
                          {FEATURE_LABEL[f]}
                          {!TOGGLE_FEATURES.has(f) && <b className="ml-1 text-slate-900">{formatLimit(f, value)}</b>}
                        </span>
                      </li>
                    );
                  })}
                </ul>

                <div className="mt-6">
                  {plan.tier === 'FREE' ? (
                    <Button variant="outline" className="w-full" disabled>
                      {isCurrent ? tx('Gói hiện tại') : tx('Mặc định khi đăng ký')}
                    </Button>
                  ) : (
                    <Button
                      variant={highlighted ? 'primary' : 'outline'}
                      className="w-full"
                      disabled={!canBuy}
                      isLoading={buying === plan.tier}
                      onClick={() => handleBuy(plan.tier)}
                    >
                      {!isBuyer
                        ? tx('Đăng nhập để nâng cấp')
                        : isCurrent ? tx('Gia hạn thêm') : isLower ? tx('Đang dùng gói cao hơn') : tx('Nâng cấp')}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
      </div>

      <p className="mt-8 text-center text-xs text-slate-500">
        {tx('Đây là thanh toán giả lập cho mục đích demo: không thu tiền thật.')}
      </p>
    </div>
  );
}
