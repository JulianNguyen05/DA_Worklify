import React from 'react';
import { cn } from '@/utils/cn';
import PageBand, { useShell } from '../PageBand';

/**
 * Đầu trang: tiêu đề + mô tả bên trái, nút hành động bên phải.
 * `count`: số mục của trang, hiện nhạt cạnh tiêu đề. `actions` chỉ dành cho thứ bấm được.
 * Trong MainLayout tự nằm trên dải đầu trang (PageBand); `overlap` khi ngay bên dưới là hàng thẻ.
 */
export default function PageHeader({ title, count, description, actions, className, overlap, children }) {
  const inMain = useShell() === 'main';
  const content = (
    <div className={cn('flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between', !inMain && 'mb-6', className)}>
      <div className="min-w-0">
        <h1 className={cn('title-mask font-display font-semibold tracking-tight text-slate-900', inMain ? 'text-[2rem] leading-tight sm:text-5xl sm:leading-[1.12]' : 'text-2xl sm:text-[2rem] sm:leading-tight')}>
          <span className="block">
            {title}
            {count != null && <span className="ml-3 text-[0.6em] font-medium tabular-nums text-slate-400">{count}</span>}
          </span>
        </h1>
        {description && <p className={cn('mt-2 max-w-2xl text-slate-500', inMain ? 'text-base' : 'text-sm')}>{description}</p>}
        {children}
      </div>
      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {actions}
        </div>
      )}
    </div>
  );
  return inMain ? <PageBand overlap={overlap}>{content}</PageBand> : content;
}
