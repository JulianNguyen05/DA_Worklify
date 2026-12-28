import React from 'react';
import { cn } from '@/utils/cn';
import ActivePill from '../ActivePill';

/**
 * Thanh tab. items: [{ value, label, count?, icon? }]
 * variant 'underline' (gạch chân) hoặc 'pills' (segmented). Nền/gạch của tab đang chọn trượt theo lựa chọn.
 */
export default function Tabs({ items, value, onChange, variant = 'underline', className }) {
  const pills = variant === 'pills';
  return (
    <div
      className={cn(
        'relative',
        pills ? 'inline-flex max-w-full flex-wrap gap-1 rounded-[1.375rem] bg-slate-100 p-1' : 'flex gap-6 overflow-x-auto overflow-y-hidden border-b border-slate-200',
        className,
      )}
    >
      <ActivePill value={value} line={!pills} className={pills ? 'rounded-full bg-surface shadow-xs' : 'bg-brand-600'} />
      {items.map((it) => {
        const active = it.value === value;
        const Icon = it.icon;
        return (
          <button
            key={it.value}
            type="button"
            data-active={active}
            onClick={() => onChange(it.value)}
            className={cn(
              'relative inline-flex shrink-0 items-center text-sm font-medium transition-colors',
              pills ? 'gap-1.5 rounded-full px-3.5 py-1.5' : 'gap-2 pb-3 pt-1',
              active ? (pills ? 'text-slate-900' : 'text-brand-700') : 'text-slate-500 hover:text-slate-800',
            )}
          >
            {Icon && <Icon className="h-4 w-4" />}
            {it.label}
            {it.count !== undefined && (
              <span className={cn('rounded-full px-1.5 text-xs tabular-nums', active ? 'bg-brand-50 text-brand-700' : 'bg-slate-200 text-slate-600')}>
                {it.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
