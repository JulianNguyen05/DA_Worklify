import toast from 'react-hot-toast';
import { Crown } from 'lucide-react';
import { tx } from '@/i18n';

/**
 * Toast "cần nâng cấp gói" có nút tới trang Bảng giá. Được axiosClient gọi khi API trả 402,
 * dùng id cố định để không hiện chồng nhiều toast.
 */
export function showUpgradePrompt(message) {
  toast.custom(
    (t) => (
      <div className="pointer-events-auto flex max-w-md items-start gap-3 rounded-xl border border-amber-200 bg-surface p-4 shadow-pop">
        <Crown className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-900">{tx('Cần nâng cấp gói')}</p>
          <p className="mt-0.5 text-sm text-slate-600">{message}</p>
          <div className="mt-3 flex gap-2">
            <a
              href="/pricing"
              className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
            >
              {tx('Xem bảng giá')}
            </a>
            <button
              type="button"
              onClick={() => toast.dismiss(t.id)}
              className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              {tx('Để sau')}
            </button>
          </div>
        </div>
      </div>
    ),
    { id: 'plan-upgrade', duration: 8000 },
  );
}
