import React from 'react';
import { CalendarClock, MapPin, MessageSquare, Phone, Video } from 'lucide-react';
import { cn } from '@/utils/cn';
import { formatDate, formatTimeDayMonth } from '@/utils/formatDate';
import { parseServerDate, isPast } from '@/utils/serverDate';
import { locale, tx } from '@/i18n';

export const INTERVIEW_MODES = {
  ONLINE: { label: tx("Trực tuyến"), icon: Video },
  ONSITE: { label: tx("Tại văn phòng"), icon: MapPin },
  PHONE: { label: tx("Qua điện thoại"), icon: Phone },
};

const STATUS = {
  PROPOSED: { label: tx("Chờ ứng viên xác nhận"), tone: 'bg-amber-50 text-amber-700' },
  CONFIRMED: { label: tx("Đã xác nhận"), tone: 'bg-emerald-50 text-emerald-700' },
  CHANGE_REQUESTED: { label: tx("Xin đổi lịch"), tone: 'bg-rose-50 text-rose-700' },
};

/** Nhãn trạng thái lịch; `compact` kèm giờ hẹn, dùng trong bảng danh sách hồ sơ. */
export function InterviewStatusBadge({ interview, compact = false }) {
  const s = STATUS[interview.status] || STATUS.PROPOSED;
  return (
    <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium', s.tone)}>
      {compact ? `${formatTimeDayMonth(interview.scheduledAt)} · ${s.label}` : s.label}
    </span>
  );
}

/** Lịch phỏng vấn của một đơn, dùng cho cả ứng viên và nhà tuyển dụng; `children` là các nút thao tác. */
export default function InterviewCard({ interview, children, className }) {
  const mode = INTERVIEW_MODES[interview.mode] || INTERVIEW_MODES.ONLINE;
  const ModeIcon = mode.icon;
  const start = parseServerDate(interview.scheduledAt);
  const end = new Date(start.getTime() + interview.durationMinutes * 60000);
  const time = (d) => d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Ho_Chi_Minh' });
  const weekday = start.toLocaleDateString(locale, { weekday: 'long', timeZone: 'Asia/Ho_Chi_Minh' });

  return (
    <section aria-label={tx("Lịch phỏng vấn")} className={cn('rounded-xl border border-violet-200 bg-violet-50/50 p-4 text-sm text-slate-700', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="flex items-center gap-2 font-semibold text-slate-900">
          <CalendarClock className="h-4 w-4 text-violet-600" /> {tx("Lịch phỏng vấn")}
        </h4>
        <div className="flex gap-1.5">
          {isPast(interview.scheduledAt) && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">{tx("Đã qua")}</span>
          )}
          <InterviewStatusBadge interview={interview} />
        </div>
      </div>

      <p className="mt-3 text-base font-semibold text-slate-900">
        {time(start)} – {time(end)}, <span className="capitalize">{weekday}</span> {formatDate(interview.scheduledAt)}
      </p>
      <p className="mt-1.5 flex items-start gap-2">
        <ModeIcon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
        <span className="min-w-0 break-words">
          {mode.label}
          {interview.mode === 'ONLINE' && (interview.location
            ? <>: <a href={interview.location} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-600 underline break-all">{interview.location}</a></>
            : <span className="text-slate-500"> ({tx("link sẽ được gửi sau")})</span>)}
          {interview.mode === 'ONSITE' && `: ${interview.location}`}
        </span>
      </p>
      {interview.note && <p className="mt-2 whitespace-pre-wrap break-words">{interview.note}</p>}
      {interview.candidateMessage && (
        <p className="mt-3 flex items-start gap-2 border-t border-violet-200 pt-3">
          <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
          <span className="min-w-0"><b className="font-semibold text-slate-900">{tx("Ứng viên trả lời:")}</b>{' '}
            <span className="whitespace-pre-wrap break-words">{interview.candidateMessage}</span></span>
        </p>
      )}
      {children && <div className="mt-4 flex flex-wrap gap-2">{children}</div>}
    </section>
  );
}
