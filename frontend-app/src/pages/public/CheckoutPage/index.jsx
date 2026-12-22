import { getRole } from '@/features/auth/session';
import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, CreditCard, ShieldAlert, XCircle } from 'lucide-react';
import subscriptionService from '@/features/subscription/subscriptionService';
import { TIER_LABEL, formatVnd, formatDate, notifyPlanChanged } from '@/features/subscription/planMeta';
import Button, { buttonClasses } from '@/components/common/Button';
import Spinner from '@/components/common/Spinner';
import { tx } from '@/i18n';

const MY_PLAN_PATH = {
  CANDIDATE: '/candidate/plan',
  EMPLOYER: '/employer/plan',
};

// Trang thanh toán GIẢ LẬP: thay cho bước chuyển sang cổng thanh toán thật.
export default function CheckoutPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const role = getRole();
  const [tx_, setTx] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    if (role !== 'CANDIDATE' && role !== 'EMPLOYER') {
      navigate('/auth/login', { replace: true });
      return;
    }
    subscriptionService.getCheckout(id)
      .then((res) => setTx(res.data))
      .catch((e) => setError(e.response?.data?.message || tx('Không tìm thấy đơn thanh toán.')));
  }, [id, role, navigate]);

  const act = async (kind) => {
    setBusy(kind);
    setError('');
    try {
      const res = kind === 'pay' ? await subscriptionService.pay(id) : await subscriptionService.cancel(id);
      setTx(res.data);
      if (kind === 'pay') notifyPlanChanged();
    } catch (e) {
      setError(e.response?.data?.message || tx('Thao tác thất bại.'));
    } finally {
      setBusy(null);
    }
  };

  if (!tx_ && !error) {
    return <div className="flex justify-center py-24"><Spinner /></div>;
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-12">
      <div className="card p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
            <CreditCard className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">{tx('Thanh toán')}</h1>
            <p className="text-sm text-slate-500">{tx('Mã đơn')} #{id}</p>
          </div>
        </div>

        {error && (
          <p className="mt-5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
        )}

        {tx_ && (
          <>
            <dl className="mt-6 space-y-3 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">{tx('Gói')}</dt><dd className="font-semibold text-slate-900">{TIER_LABEL[tx_.tier] || tx_.planName}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">{tx('Thời hạn')}</dt><dd className="font-semibold text-slate-900">{tx('{{n}} tháng', { n: tx_.months })}</dd></div>
              <div className="flex justify-between border-t border-slate-100 pt-3"><dt className="text-slate-500">{tx('Tổng tiền')}</dt><dd className="text-lg font-bold text-slate-900">{formatVnd(tx_.amount)}</dd></div>
            </dl>

            {tx_.status === 'PENDING' && (
              <>
                {tx_.carryOverDays > 0 && (
                  <p className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                    {tx('Thời gian còn lại của gói {{plan}} được quy đổi thành {{days}} ngày gói mới và cộng vào hạn sử dụng.', {
                      plan: tx_.carryOverFromPlan, days: tx_.carryOverDays,
                    })}
                  </p>
                )}
                <div className="mt-6 flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span>{tx('Cổng thanh toán giả lập: bấm "Thanh toán" là giao dịch thành công ngay, không thu tiền thật.')}</span>
                </div>
                <div className="mt-6 flex flex-col gap-2 sm:flex-row-reverse">
                  <Button className="w-full sm:flex-1" isLoading={busy === 'pay'} disabled={!!busy} onClick={() => act('pay')}>
                    {tx('Thanh toán {{amount}}', { amount: formatVnd(tx_.amount) })}
                  </Button>
                  <Button variant="outline" className="w-full sm:w-auto" isLoading={busy === 'cancel'} disabled={!!busy} onClick={() => act('cancel')}>
                    {tx('Huỷ đơn')}
                  </Button>
                </div>
              </>
            )}

            {tx_.status === 'PAID' && (
              <div className="mt-6 text-center">
                <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
                <p className="mt-2 font-semibold text-slate-900">{tx('Thanh toán thành công!')}</p>
                <p className="mt-1 text-sm text-slate-500">
                  {tx('Gói {{plan}} đã được kích hoạt ({{date}}).', { plan: TIER_LABEL[tx_.tier], date: formatDate(tx_.paidAt) })}
                </p>
                <Link to={MY_PLAN_PATH[role] || '/'} className={buttonClasses({ className: 'mt-5' })}>
                  {tx('Xem gói của tôi')}
                </Link>
              </div>
            )}

            {tx_.status === 'CANCELLED' && (
              <div className="mt-6 text-center">
                <XCircle className="mx-auto h-12 w-12 text-slate-400" />
                <p className="mt-2 font-semibold text-slate-900">{tx('Đơn đã huỷ')}</p>
                <Link to="/pricing" className={buttonClasses({ variant: 'outline', className: 'mt-5' })}>
                  {tx('Quay lại bảng giá')}
                </Link>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
