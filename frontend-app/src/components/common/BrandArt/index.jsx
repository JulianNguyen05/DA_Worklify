import React from 'react';
import { cn } from '@/utils/cn';

/**
 * Hình trang trí đầu trang: chữ W của logo phóng lớn, hai dải cam và xanh màu nhạt, bị khung cắt trên dưới.
 * Cỡ theo chiều cao khung (cao hết khung, bám mép phải); khung chứa phải có `overflow-hidden`.
 * `whole`: hiện trọn chữ W ở 2/5 bên phải, dùng cho khung cao (trang chủ, 404) để không lấn sang phần chữ.
 */
export default function BrandArt({ whole = false, className }) {
  return (
    <svg
      viewBox="230 0 490 220"
      fill="none"
      strokeWidth="58"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn('brand-art pointer-events-none absolute inset-y-0 right-0 h-full', whole ? 'w-2/5 overflow-visible' : 'w-auto', className)}
    >
      <path d="M400 -60L520 250L640 -60" pathLength="1" stroke="var(--brand-art-cool)" />
      <path d="M262 -60L382 250L502 -60" pathLength="1" stroke="var(--brand-art-warm)" />
    </svg>
  );
}
