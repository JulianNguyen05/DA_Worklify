import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { cn } from '@/utils/cn';
import CountUp from '../CountUp';

const TONES = {
  brand: 'text-brand-600',
  emerald: 'text-emerald-600',
  amber: 'text-amber-600',
  rose: 'text-rose-600',
  violet: 'text-violet-600',
  slate: 'text-slate-500',
  sky: 'text-sky-600',
};

/** Ô số liệu: nhãn, giá trị lớn, mô tả nhỏ, icon; truyền `to` để thành link. */
export default function StatCard({ label, value, hint, icon: Icon, tone = 'brand', to, onClick, className }) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        {Icon && <Icon className={cn('h-5 w-5 shrink-0', TONES[tone] || TONES.brand)} aria-hidden="true" />}
      </div>
      <p className="mt-3 font-display text-4xl font-semibold leading-none tracking-tight text-slate-900 tabular-nums"><CountUp value={value} /></p>
      {(hint || to) && (
        <p className="mt-2.5 flex items-center gap-1 text-xs text-slate-500">
          {hint}
          {to && <ArrowUpRight className="ml-auto h-4 w-4 text-slate-300 transition-colors group-hover:text-brand-600" />}
        </p>
      )}
    </>
  );
  const cls = cn('card group block p-5', (to || onClick) && 'card-hover', className);
  if (to) return <Link to={to} className={cls}>{body}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={cn(cls, 'w-full text-left')}>{body}</button>;
  return <div className={cls}>{body}</div>;
}
