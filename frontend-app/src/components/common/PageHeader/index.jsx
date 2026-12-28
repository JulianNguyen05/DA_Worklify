import React from 'react';
import { cn } from '@/utils/cn';
import PageBand, { useShell } from '../PageBand';

/**
 * Đầu trang: tiêu đề + mô tả bên trái, nút hành động bên phải.
 * Trong MainLayout tự nằm trên dải xanh đêm (PageBand); `overlap` khi ngay bên dưới là hàng thẻ.
 */
export default function PageHeader({ title, description, actions, className, overlap, children }) {
  const inMain = useShell() === 'main';
  const content = (
    <div className={cn('flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between', !inMain && 'mb-6', className)}>
      <div className="min-w-0">
        <h1 className={cn('title-mask font-display font-bold tracking-tight text-slate-900', inMain ? 'text-3xl sm:text-4xl sm:leading-tight' : 'text-2xl sm:text-[1.75rem] sm:leading-tight')}>
          <span className="block">{title}</span>
        </h1>
        {description && <p className={cn('mt-1.5 max-w-2xl text-slate-500', inMain ? 'text-base' : 'text-sm')}>{description}</p>}
        {children}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
  return inMain ? <PageBand overlap={overlap}>{content}</PageBand> : content;
}
