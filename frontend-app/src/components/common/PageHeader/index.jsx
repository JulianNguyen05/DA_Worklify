import React from 'react';
import { cn } from '@/utils/cn';
import PageBand, { useShell } from '../PageBand';

/**
 * Đầu trang: tiêu đề + mô tả bên trái, nút hành động bên phải.
 * Trong MainLayout tự nằm trên dải đầu trang (PageBand); `overlap` khi ngay bên dưới là hàng thẻ.
 */
export default function PageHeader({ title, description, actions, className, overlap, children }) {
  const inMain = useShell() === 'main';
  const content = (
    <div className={cn('flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between', !inMain && 'mb-6', className)}>
      <div className="min-w-0">
        <h1 className={cn('title-mask font-display font-semibold tracking-tight text-slate-900', inMain ? 'text-[2rem] leading-tight sm:text-5xl sm:leading-[1.12]' : 'text-2xl sm:text-[2rem] sm:leading-tight')}>
          <span className="block">{title}</span>
        </h1>
        {description && <p className={cn('mt-2 max-w-2xl text-slate-500', inMain ? 'text-base' : 'text-sm')}>{description}</p>}
        {children}
      </div>
      {actions && (
        <div className="relative isolate flex shrink-0 flex-wrap items-center gap-2">
          {/* Chừa trống quanh nút để chùm sợi không chạy xuyên qua chữ */}
          {inMain && <span className="absolute -inset-x-5 -inset-y-3 -z-10 hidden rounded-full bg-band blur-md md:block" aria-hidden="true" />}
          {actions}
        </div>
      )}
    </div>
  );
  return inMain ? <PageBand overlap={overlap}>{content}</PageBand> : content;
}
