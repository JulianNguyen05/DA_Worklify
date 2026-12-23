import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell } from 'lucide-react';
import notificationService from '@/features/notification/notificationService';
import { getRole } from '@/features/auth/session';
import { formatTimeDayMonth } from '@/utils/formatDate';
import { cn } from '@/utils/cn';
import { tx } from '@/i18n';

const POLL_MS = 30000;
const PAGE_SIZE = 10;

/** Chuông thông báo của ứng viên và nhà tuyển dụng: số chưa đọc hỏi lại mỗi 30 giây khi tab đang mở. */
export default function NotificationBell() {
  const role = getRole();
  if (role !== 'CANDIDATE' && role !== 'EMPLOYER') return null;
  return <BellMenu />;
}

function BellMenu() {
  const navigate = useNavigate();
  const ref = useRef(null);
  const lastPage = useRef(0);
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState([]);
  const [page, setPage] = useState({ number: 0, total: 0 });
  const [status, setStatus] = useState('idle'); // idle | loading | error

  const refreshCount = useCallback(async () => {
    if (document.hidden) return;
    try {
      const res = await notificationService.unreadCount();
      setUnread(res.data ?? 0);
    } catch {
      // Mất mạng thoáng qua: giữ số cũ, lần hỏi sau tự cập nhật
    }
  }, []);

  useEffect(() => {
    refreshCount();
    const timer = setInterval(refreshCount, POLL_MS);
    document.addEventListener('visibilitychange', refreshCount);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshCount);
    };
  }, [refreshCount]);

  useEffect(() => {
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const load = async (number) => {
    lastPage.current = number;
    setStatus('loading');
    try {
      const { data } = await notificationService.list(number, PAGE_SIZE);
      setItems((old) => {
        if (number === 0) return data.content;
        // Có thông báo mới chen vào thì trang sau lặp lại vài dòng cũ
        const seen = new Set(old.map((n) => n.id));
        return [...old, ...data.content.filter((n) => !seen.has(n.id))];
      });
      setPage({ number, total: data.totalPages });
      setStatus('idle');
    } catch {
      setStatus('error');
    }
  };

  const toggle = () => {
    if (!open) {
      load(0);
      refreshCount();
    }
    setOpen(!open);
  };

  const openItem = (n) => {
    setOpen(false);
    if (!n.read) {
      setUnread((c) => Math.max(0, c - 1));
      notificationService.markRead(n.id).catch(() => refreshCount());
    }
    if (n.link) navigate(n.link);
  };

  const readAll = async () => {
    try {
      await notificationService.markAllRead();
      setUnread(0);
      setItems((old) => old.map((n) => ({ ...n, read: true })));
    } catch {
      refreshCount();
    }
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-label={unread > 0 ? tx("Thông báo, {{count}} chưa đọc", { count: unread }) : tx("Thông báo")}
        className={cn(
          'relative flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/20',
          open && 'bg-slate-100',
        )}
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-600 px-1 text-[11px] font-semibold leading-none text-white theme-light">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-x-3 top-16 z-50 overflow-hidden rounded-xl border border-slate-200 bg-surface shadow-pop animate-pop-in sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <p className="text-sm font-semibold text-slate-900">{tx("Thông báo")}</p>
            {unread > 0 && (
              <button type="button" onClick={readAll} className="text-xs font-medium text-brand-600 hover:underline">
                {tx("Đánh dấu tất cả đã đọc")}
              </button>
            )}
          </div>
          <div className="max-h-[min(28rem,70vh)] overflow-y-auto">
            {items.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => openItem(n)}
                className={cn(
                  'flex w-full gap-3 border-b border-slate-100 px-4 py-3 text-left last:border-0 hover:bg-slate-50',
                  !n.read && 'bg-brand-50/60',
                )}
              >
                <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-brand-600')} />
                <span className="min-w-0 flex-1">
                  <span className={cn('block text-sm text-slate-900', !n.read && 'font-semibold')}>{n.title}</span>
                  {n.message && <span className="mt-0.5 line-clamp-2 block text-sm text-slate-600">{n.message}</span>}
                  <span className="mt-1 block text-xs text-slate-500">{formatTimeDayMonth(n.createdAt)}</span>
                </span>
              </button>
            ))}
            {status === 'error' && (
              <div className="px-4 py-6 text-center text-sm text-slate-600">
                {tx("Không tải được thông báo.")}{' '}
                <button type="button" onClick={() => load(lastPage.current)} className="font-medium text-brand-600 hover:underline">
                  {tx("Thử lại")}
                </button>
              </div>
            )}
            {status === 'loading' && items.length === 0 && (
              <p className="px-4 py-8 text-center text-sm text-slate-500">{tx("Đang tải...")}</p>
            )}
            {status === 'idle' && items.length === 0 && (
              <p className="px-4 py-8 text-center text-sm text-slate-500">{tx("Chưa có thông báo nào.")}</p>
            )}
            {status !== 'error' && items.length > 0 && page.number + 1 < page.total && (
              <button
                type="button"
                disabled={status === 'loading'}
                onClick={() => load(page.number + 1)}
                className="w-full px-4 py-3 text-center text-sm font-medium text-brand-600 hover:bg-slate-50 disabled:opacity-60"
              >
                {tx("Xem thêm")}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
