import React, { useEffect, useState } from 'react';
import {
  Sparkles, Languages, Clock, CheckCircle2, XCircle, Loader2, Inbox, MessageSquareText,
} from 'lucide-react';
import Modal from '../../common/Modal';
import candidateService from '../../../features/candidate/candidateService';
import { tx } from '@/i18n';
import { formatDate } from '@/utils/formatDate';

// Kỹ năng ứng viên tự thêm dùng được ngay, admin chỉ kiểm tra lại (hậu kiểm);
// ngôn ngữ (và đề xuất kỹ năng cũ) phải chờ admin duyệt mới chọn được.
const isAdded = (s) => s.requestType === 'CREATE' && s.targetReferenceValueId != null;

const STATUS = {
  PENDING: { icon: Clock, tone: 'bg-amber-50 text-amber-700 ring-amber-200' },
  APPROVED: { icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  REJECTED: { icon: XCircle, tone: 'bg-rose-50 text-rose-700 ring-rose-200' },
};

function statusText(s) {
  if (isAdded(s)) {
    return {
      PENDING: [tx('Đang dùng'), tx('Bạn dùng được ngay, admin sẽ kiểm tra lại tên.')],
      APPROVED: [tx('Đã xác nhận'), tx('Admin đã giữ kỹ năng này trong danh mục.')],
      REJECTED: [tx('Đã gộp/gỡ'), tx('Admin đã gộp vào kỹ năng có sẵn hoặc gỡ khỏi danh mục.')],
    }[s.status];
  }
  return {
    PENDING: [tx('Chờ duyệt'), tx('Chọn được trong hồ sơ sau khi admin duyệt.')],
    APPROVED: [tx('Đã duyệt'), tx('Đã có trong danh mục, bạn có thể chọn trong hồ sơ.')],
    REJECTED: [tx('Đã từ chối'), null],
  }[s.status];
}

const GROUPS = [
  { type: 'SKILL', label: tx('Kỹ năng'), icon: Sparkles },
  { type: 'LANGUAGE', label: tx('Ngôn ngữ'), icon: Languages },
];

function SuggestionRow({ s, Icon }) {
  const st = STATUS[s.status] || STATUS.PENDING;
  const [label, hint] = statusText(s) || [s.status, null];
  const StatusIcon = st.icon;
  return (
    <li className="flex items-start gap-3 px-4 py-3">
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p className="truncate font-semibold text-slate-900">{s.name}</p>
          <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${st.tone}`}>
            <StatusIcon className="h-3.5 w-3.5" />
            {label}
          </span>
        </div>
        <p className="mt-0.5 text-xs text-slate-500">
          {hint}
          {s.createdAt && (
            <span className="text-slate-400">{hint ? ' · ' : ''}{formatDate(s.createdAt)}</span>
          )}
        </p>
        {s.reviewNote && (
          <p className={`mt-2 flex gap-1.5 rounded-lg px-2.5 py-1.5 text-xs whitespace-pre-wrap ${s.status === 'REJECTED' ? 'bg-rose-50 text-rose-700' : 'bg-slate-50 text-slate-600'}`}>
            <MessageSquareText className="mt-px h-3.5 w-3.5 shrink-0" />
            <span>{tx('Ghi chú của admin: {{note}}', { note: s.reviewNote })}</span>
          </p>
        )}
      </div>
    </li>
  );
}

/** Danh sách kỹ năng ứng viên đã tự thêm và ngôn ngữ đã đề xuất, kèm trạng thái và ghi chú của admin. */
export default function MySuggestionsModal({ isOpen, onClose, userId }) {
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!isOpen || !userId) return;
    setIsLoading(true);
    setError(null);
    candidateService.getMySuggestions(userId)
      .then((res) => setItems(res?.data || []))
      .catch(() => setError(tx('Không tải được danh sách đề xuất.')))
      .finally(() => setIsLoading(false));
  }, [isOpen, userId]);

  const groups = GROUPS
    .map((g) => ({ ...g, rows: items.filter((s) => s.type === g.type) }))
    .filter((g) => g.rows.length > 0);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      closeOnBackdrop
      title={tx('Đề xuất của tôi')}
      description={tx('Kỹ năng bạn tự thêm vào danh mục và ngôn ngữ bạn đề xuất, cùng kết quả admin kiểm tra.')}
    >
      <div className="space-y-5 p-5">
        {isLoading ? (
          <p className="flex items-center justify-center gap-2 py-10 text-sm text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin" /> {tx('Đang tải...')}
          </p>
        ) : error ? (
          <p className="rounded-lg bg-rose-50 px-4 py-3 text-center text-sm text-rose-700">{error}</p>
        ) : groups.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-10 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <Inbox className="h-6 w-6" />
            </span>
            <p className="text-sm font-medium text-slate-700">{tx('Chưa có đề xuất nào')}</p>
            <p className="max-w-xs text-xs text-slate-500">
              {tx('Khi bạn gõ một kỹ năng chưa có trong danh mục hoặc đề xuất ngôn ngữ mới, nó sẽ hiện ở đây.')}
            </p>
          </div>
        ) : (
          groups.map((g) => (
            <section key={g.type}>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                {g.label} <span className="font-normal text-slate-400">· {g.rows.length}</span>
              </h4>
              <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
                {g.rows.map((s) => <SuggestionRow key={s.id} s={s} Icon={g.icon} />)}
              </ul>
            </section>
          ))
        )}
      </div>
    </Modal>
  );
}
