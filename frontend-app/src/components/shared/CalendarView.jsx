import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowRight, CalendarCheck, CalendarDays, ChevronLeft, ChevronRight, Hourglass, Users } from 'lucide-react';
import Button, { buttonClasses } from '@/components/common/Button';
import Card, { CardHeader } from '@/components/common/Card';
import PageHeader from '@/components/common/PageHeader';
import { Skeleton } from '@/components/common/Spinner';
import { INTERVIEW_MODES } from '@/components/shared/InterviewCard';
import calendarService from '@/features/calendar/calendarService';
import {
  addDays, daysBetween, eventDay, eventEndTime, eventTime, formatDay, groupByDay, isDayKey, monthGrid, monthOf,
  shiftMonth, todayKey,
} from '@/features/calendar/calendarDates';
import { INTERVIEW_STATUS, eventLink, interviewStatus, isInterview, mainInterview, needsAction } from '@/features/calendar/calendarEvents';
import { formatDayMonth } from '@/utils/formatDate';
import { isPast } from '@/utils/serverDate';
import { cn } from '@/utils/cn';
import { locale, tx } from '@/i18n';

const UPCOMING_DAYS = 30;
const SOON_DAYS = 3; // hạn nộp còn từng này ngày thì nhấn mạnh
const MAX_CHIPS = 3;

function relativeDay(day, today) {
  const n = daysBetween(today, day);
  if (n === 0) return tx("Hôm nay");
  if (n === 1) return tx("Ngày mai");
  return n > 1 ? tx("Còn {{n}} ngày", { n }) : tx("Đã qua");
}

const longDay = (day) => formatDay(day, locale, { weekday: 'long', day: 'numeric', month: 'long' });

function StatusBadge({ event, role }) {
  const status = interviewStatus(event, role);
  if (!status.label) return null;
  const Icon = status.icon;
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium', status.tone)}>
      <Icon className="h-3.5 w-3.5 shrink-0" /> {status.label}
    </span>
  );
}

/** Mục trong ô ngày (màn hình rộng): phỏng vấn tô đặc, hạn nộp chỉ là dòng chữ có biểu tượng. */
function DayChip({ event, role }) {
  const interview = isInterview(event);
  const status = interview ? interviewStatus(event, role) : null;
  const Icon = status?.icon || Hourglass;
  return (
    <Link
      to={eventLink(event, role)}
      title={`${eventTime(event)} ${event.jobTitle}${event.withName ? ` · ${event.withName}` : ''}`}
      className={cn(
        'relative flex items-center gap-1 rounded-md px-1.5 py-1 text-xs leading-tight focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
        !interview && 'text-slate-600 hover:bg-slate-100',
        interview && (isPast(event.at)
          ? 'bg-slate-200 font-medium text-slate-700 hover:bg-slate-300'
          : cn('font-semibold', status.solid, status.hover)),
      )}
    >
      <Icon className={cn('h-3.5 w-3.5 shrink-0', !interview && 'text-cyan-700')} />
      <span className="truncate">{interview ? `${eventTime(event)} ${(role === 'EMPLOYER' && event.withName) || event.jobTitle}` : event.jobTitle}</span>
    </Link>
  );
}

/** Màn hình nhỏ: chỉ còn biểu tượng và số lượng, chi tiết xem ở danh sách bên dưới. */
function DayMarks({ events, role }) {
  const interviews = events.filter(isInterview);
  const deadlines = events.length - interviews.length;
  const first = mainInterview(events, role);
  const status = first && interviewStatus(first, role);
  const Icon = status?.icon;
  return (
    <span className="flex flex-col items-center gap-0.5 md:hidden" aria-hidden="true">
      {first && (
        <span className={cn('flex h-5 items-center gap-0.5 rounded-full px-1 text-[11px] font-bold',
          isPast(first.at) ? 'bg-slate-200 text-slate-700' : status.solid)}>
          <Icon className="h-3.5 w-3.5" />{interviews.length > 1 && interviews.length}
        </span>
      )}
      {deadlines > 0 && (
        <span className="flex items-center text-[11px] font-medium text-slate-600">
          <Hourglass className="h-3 w-3 text-cyan-700" />{deadlines > 1 && deadlines}
        </span>
      )}
    </span>
  );
}

function DayCell({ day, month, today, selected, events, role, onSelect }) {
  const interviews = events.filter(isInterview).length;
  const deadlines = events.length - interviews;
  const label = [
    longDay(day),
    interviews > 0 && tx("{{n}} lịch phỏng vấn", { n: interviews }),
    deadlines > 0 && tx("{{n}} hạn nộp", { n: deadlines }),
  ].filter(Boolean).join(', ');
  const shown = events.length > MAX_CHIPS ? events.slice(0, MAX_CHIPS - 1) : events;
  const main = mainInterview(events, role);

  return (
    <div className={cn(
      'relative flex min-h-16 min-w-0 flex-col items-center gap-1 border-b border-r border-slate-200 p-1 md:min-h-28 md:items-stretch',
      main && !isPast(main.at) && interviewStatus(main, role).soft,
      selected && 'z-10 ring-2 ring-inset ring-brand-500',
    )}>
      {/* Nút phủ cả ô để chọn ngày; các mục là link riêng nằm trên nút */}
      <button type="button" onClick={() => onSelect(day)} aria-label={label} aria-pressed={selected}
        aria-current={day === today ? 'date' : undefined}
        className="absolute inset-0 hover:bg-slate-500/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500" />
      <span aria-hidden="true" className={cn(
        'pointer-events-none relative flex h-6 min-w-6 items-center justify-center self-center rounded-full px-1 text-xs font-semibold tabular-nums md:self-start',
        day === today ? 'bg-brand-600 text-white' : monthOf(day) === month ? 'text-slate-800' : 'text-slate-400',
      )}>
        {Number(day.slice(8))}
      </span>
      <div className="pointer-events-none relative"><DayMarks events={events} role={role} /></div>
      <div className="hidden flex-col gap-0.5 md:flex">
        {shown.map((e) => <DayChip key={`${e.type}-${e.applicationId ?? e.jobId}`} event={e} role={role} />)}
        {events.length > shown.length && (
          <span className="pointer-events-none relative px-1.5 text-xs font-medium text-slate-500">
            {tx("+{{n}} mục khác", { n: events.length - shown.length })}
          </span>
        )}
      </div>
    </div>
  );
}

function AgendaItem({ event, role, today, showDay = false }) {
  const interview = isInterview(event);
  const day = eventDay(event);
  const past = isPast(event.at);
  const left = daysBetween(today, day);
  const status = interview ? interviewStatus(event, role) : null;
  const Icon = interview ? Users : Hourglass;
  return (
    <li>
      <Link to={eventLink(event, role)} className="group flex gap-3 px-4 py-3.5 transition-colors hover:bg-slate-50">
        <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
          !interview && 'border border-slate-200 text-cyan-700',
          interview && (past ? 'bg-slate-200 text-slate-700' : status.solid))}>
          <Icon className="h-[18px] w-[18px]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className={cn('block text-xs', interview ? cn('font-semibold', past ? 'text-slate-600' : status.text) : 'text-slate-500')}>
            {interview ? tx("Phỏng vấn") : tx("Hạn nộp hồ sơ")}
            {showDay && ` · ${formatDay(day, locale, { weekday: 'short' })} ${formatDayMonth(event.at)}`}
          </span>
          <span className={cn('mt-0.5 block break-words text-sm text-slate-900 group-hover:text-brand-700', interview ? 'font-semibold' : 'font-medium')}>
            {event.jobTitle}
          </span>
          {event.withName && <span className="block break-words text-[13px] text-slate-600">{event.withName}</span>}
          <span className="mt-0.5 block text-[13px] text-slate-600">
            {interview
              ? `${eventTime(event)} – ${eventEndTime(event)} · ${INTERVIEW_MODES[event.interviewMode]?.label}`
              : tx("Trước {{time}}", { time: eventTime(event) })}
          </span>
          <span className="mt-1.5 flex flex-wrap gap-1.5 empty:hidden">
            {interview && !past && <StatusBadge event={event} role={role} />}
            {interview && past && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">{tx("Đã qua")}</span>
            )}
            {!past && (showDay || !interview) && left <= SOON_DAYS && (
              <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', interview ? 'bg-slate-100 text-slate-700' : 'bg-cyan-50 text-cyan-800')}>
                {relativeDay(day, today)}
              </span>
            )}
          </span>
        </span>
      </Link>
    </li>
  );
}

/** Buổi phỏng vấn gần nhất, đặt trên cùng vì là việc không được lỡ. */
function NextInterview({ event, role, today }) {
  const action = needsAction(event, role);
  const status = interviewStatus(event, role);
  return (
    <section aria-label={tx("Phỏng vấn tiếp theo")} className={cn('flex flex-col gap-4 rounded-xl border p-4 sm:flex-row sm:items-center sm:p-5', status.border, status.soft)}>
      <span className={cn('hidden h-12 w-12 shrink-0 items-center justify-center rounded-xl sm:flex', status.solid)}>
        <Users className="h-6 w-6" />
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn('flex flex-wrap items-center gap-2 text-sm font-semibold', status.text)}>
          {tx("Phỏng vấn tiếp theo")} · {relativeDay(eventDay(event), today)} <StatusBadge event={event} role={role} />
        </p>
        <p className="mt-1 break-words font-display text-lg font-bold text-slate-900">
          {eventTime(event)}, <span className="first-letter:uppercase">{longDay(eventDay(event))}</span>
        </p>
        <p className="mt-0.5 break-words text-sm text-slate-700">
          {[event.jobTitle, event.withName, INTERVIEW_MODES[event.interviewMode]?.label].filter(Boolean).join(' · ')}
        </p>
      </div>
      <Link to={eventLink(event, role)} className={buttonClasses({ variant: action ? 'primary' : 'outline' })}>
        {!action ? tx("Xem đơn") : role === 'EMPLOYER' ? tx("Gửi lịch mới") : tx("Trả lời lịch hẹn")}
        <ArrowRight className="h-4 w-4" />
      </Link>
    </section>
  );
}

function Legend({ role }) {
  return (
    <ul aria-label={tx("Chú thích")} className="flex flex-wrap gap-x-5 gap-y-2 px-4 py-3 text-xs text-slate-600">
      {Object.values(INTERVIEW_STATUS[role]).map(({ icon: Icon, label, solid }) => (
        <li key={label} className="flex items-center gap-1.5">
          <span className={cn('flex h-5 w-5 items-center justify-center rounded-md', solid)}><Icon className="h-3.5 w-3.5" /></span>
          {tx("Phỏng vấn")}: {label}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <Hourglass className="h-4 w-4 text-cyan-700" />
        {role === 'EMPLOYER' ? tx("Hạn nộp của tin đang mở") : tx("Hạn nộp của tin đã lưu, chưa ứng tuyển")}
      </li>
    </ul>
  );
}

function LoadError({ message, onRetry }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
      <span className="flex items-center gap-2"><AlertCircle className="h-4 w-4 shrink-0" /> {message}</span>
      <Button size="xs" variant="danger-outline" onClick={onRetry}>{tx("Thử lại")}</Button>
    </div>
  );
}

/** Tải các mục trong khoảng ngày; đổi khoảng khi lượt trước chưa xong thì bỏ kết quả cũ. */
function useEvents(from, to) {
  const [state, setState] = useState({ key: null, events: [], error: null });
  const [attempt, setAttempt] = useState(0);
  const key = `${from}/${to}/${attempt}`;
  useEffect(() => {
    let stale = false;
    calendarService.getEvents(from, to)
      .then((res) => !stale && setState({ key, events: res.data || [], error: null }))
      .catch((err) => !stale && setState({
        key, events: [], error: err.response?.data?.message || tx("Không tải được lịch, vui lòng thử lại."),
      }));
    return () => { stale = true; };
  }, [from, to, key]);
  const loading = state.key !== key;
  return { loading, events: loading ? [] : state.events, error: loading ? null : state.error, retry: useCallback(() => setAttempt((n) => n + 1), []) };
}

/** Trang Lịch dùng chung cho ứng viên và nhà tuyển dụng; ngày đang chọn nằm trên URL (?day=) để bấm Quay lại vẫn đúng chỗ. */
export default function CalendarView({ role }) {
  const [params, setParams] = useSearchParams();
  const today = todayKey();
  const day = isDayKey(params.get('day')) ? params.get('day') : today;
  const month = monthOf(day);
  const setDay = (next) => setParams(next === today ? {} : { day: next }, { replace: true });
  const goMonth = (n) => {
    const first = shiftMonth(day, n);
    setDay(monthOf(first) === monthOf(today) ? today : first);
  };

  const grid = useMemo(() => monthGrid(`${month}-01`), [month]);
  const current = useEvents(grid[0], grid[grid.length - 1]);
  const upcoming = useEvents(today, addDays(today, UPCOMING_DAYS));

  const byDay = useMemo(() => groupByDay(current.events), [current.events]);
  const selected = byDay[day] || [];
  const ahead = upcoming.events.filter((e) => !isPast(e.at));
  const nextInterview = ahead.find(isInterview);
  const waiting = ahead.filter((e) => needsAction(e, role));

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={role === 'EMPLOYER' ? tx("Tuyển dụng") : tx("Ứng tuyển")}
        title={tx("Lịch")}
        description={role === 'EMPLOYER'
          ? tx("Lịch phỏng vấn ứng viên và hạn nộp của các tin đang mở.")
          : tx("Lịch phỏng vấn của bạn và hạn nộp của các tin đã lưu.")}
        actions={waiting.length > 0 && (
          // Bấm để tới ngày của lịch hẹn gần nhất đang chờ xử lý (có thể không phải buổi phỏng vấn tiếp theo)
          <button type="button" onClick={() => setDay(eventDay(waiting[0]))}
            className="inline-flex items-center gap-1.5 rounded-full bg-orange-100 px-3 py-1 text-sm font-semibold text-orange-800 hover:bg-orange-200 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/40">
            <AlertCircle className="h-4 w-4" /> {tx("{{n}} lịch hẹn cần bạn xử lý", { n: waiting.length })}
          </button>
        )}
      />

      {nextInterview && <NextInterview event={nextInterview} role={role} today={today} />}
      {current.error && <LoadError message={current.error} onRetry={current.retry} />}

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="overflow-hidden">
          <div className="flex items-center gap-2 border-b border-slate-200 px-3 py-3 sm:px-4">
            <h2 aria-live="polite" className="mr-auto font-display text-lg font-bold text-slate-900 first-letter:uppercase">
              {formatDay(`${month}-01`, locale, { month: 'long', year: 'numeric' })}
            </h2>
            <Button type="button" size="sm" variant="outline" onClick={() => setDay(today)} disabled={day === today}>{tx("Hôm nay")}</Button>
            <Button type="button" size="icon" variant="ghost" onClick={() => goMonth(-1)} aria-label={tx("Tháng trước")}><ChevronLeft className="h-5 w-5" /></Button>
            <Button type="button" size="icon" variant="ghost" onClick={() => goMonth(1)} aria-label={tx("Tháng sau")}><ChevronRight className="h-5 w-5" /></Button>
          </div>
          <div aria-hidden="true" className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-semibold text-slate-500">
            {grid.slice(0, 7).map((d) => <span key={d} className="py-2">{formatDay(d, locale, { weekday: 'short' })}</span>)}
          </div>
          {/* -mr-px -mb-px: giấu viền phải / dưới cùng, trùng với viền thẻ */}
          <div aria-busy={current.loading} className={cn('-mb-px -mr-px grid grid-cols-7 transition-opacity', current.loading && 'opacity-60')}>
            {grid.map((d) => (
              <DayCell key={d} day={d} month={month} today={today} selected={d === day} events={byDay[d] || []} role={role} onSelect={setDay} />
            ))}
          </div>
          <div className="border-t border-slate-200"><Legend role={role} /></div>
        </Card>

        <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-2 xl:grid-cols-1">
          <Card className="overflow-hidden">
            <CardHeader icon={CalendarCheck} title={<span className="inline-block first-letter:uppercase">{longDay(day)}</span>}
              description={day === today ? tx("Hôm nay") : undefined} />
            {current.loading ? <div className="p-4"><Skeleton className="h-12 w-full" /></div>
              : selected.length > 0 ? (
                <ul className="divide-y divide-slate-100">
                  {selected.map((e) => <AgendaItem key={`${e.type}-${e.applicationId ?? e.jobId}`} event={e} role={role} today={today} />)}
                </ul>
              ) : <p className="px-5 py-6 text-sm text-slate-500">{current.error ? tx("Chưa tải được lịch của ngày này.") : tx("Không có lịch hẹn hay hạn nộp trong ngày này.")}</p>}
          </Card>

          <Card className="overflow-hidden">
            <CardHeader icon={CalendarDays} title={tx("Sắp tới")} description={tx("Trong {{n}} ngày tới", { n: UPCOMING_DAYS })} />
            {upcoming.loading ? <div className="p-4"><Skeleton className="h-12 w-full" /></div>
              : upcoming.error ? <div className="p-4"><LoadError message={upcoming.error} onRetry={upcoming.retry} /></div>
              : ahead.length > 0 ? (
                <ul className="divide-y divide-slate-100 xl:max-h-[480px] xl:overflow-y-auto">
                  {ahead.map((e) => <AgendaItem key={`${e.type}-${e.applicationId ?? e.jobId}`} event={e} role={role} today={today} showDay />)}
                </ul>
              ) : (
                <p className="px-5 py-6 text-sm text-slate-500">
                  {role === 'EMPLOYER'
                    ? tx("Chưa có gì sắp tới. Lịch phỏng vấn bạn đặt và hạn nộp của tin đang mở sẽ hiện ở đây.")
                    : tx("Chưa có gì sắp tới. Lịch phỏng vấn và hạn nộp của tin bạn lưu sẽ hiện ở đây.")}
                </p>
              )}
          </Card>
        </div>
      </div>
    </div>
  );
}
