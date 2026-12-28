import React, { useState } from 'react';
import { cn } from '@/utils/cn';

const SIZES = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-base',
  xl: 'h-16 w-16 text-xl',
};

// Nền nhạt + chữ đậm: theme-dark.css tự đổi cho giao diện tối. Viết đủ tên class để Tailwind sinh ra được.
const TONES = [
  'bg-brand-100 text-brand-700 ring-brand-200',
  'bg-emerald-100 text-emerald-700 ring-emerald-200',
  'bg-amber-100 text-amber-700 ring-amber-200',
  'bg-rose-100 text-rose-700 ring-rose-200',
  'bg-violet-100 text-violet-700 ring-violet-200',
  'bg-cyan-100 text-cyan-700 ring-cyan-200',
  'bg-orange-100 text-orange-700 ring-orange-200',
  'bg-fuchsia-100 text-fuchsia-700 ring-fuchsia-200',
  'bg-lime-100 text-lime-700 ring-lime-200',
  'bg-indigo-100 text-indigo-700 ring-indigo-200',
];

/** Cùng một tên luôn ra cùng một màu, ở mọi trang. */
export const toneOf = (name) => {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.codePointAt(0)) >>> 0;
  return TONES[hash % TONES.length];
};

/** Logo: hai chữ đầu của tên công ty ("Sun Bay Hotels" → SB), phân biệt tốt hơn một chữ. Người: một chữ. */
export const initialsOf = (name, square) => {
  const words = (name || '').trim().split(/\s+/).filter((w) => /^[\p{L}\p{N}]/u.test(w));
  return (words.slice(0, square ? 2 : 1).map((w) => [...w][0]).join('') || '?').toUpperCase();
};

/** Ảnh đại diện / logo; tự rơi về chữ cái đầu trên nền màu riêng khi không có ảnh hoặc ảnh lỗi. */
export default function Avatar({ src, name = '', size = 'md', square = false, className }) {
  const [failed, setFailed] = useState(false);
  const shape = square ? 'rounded-lg' : 'rounded-full';
  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        onError={() => setFailed(true)}
        className={cn('shrink-0 border border-slate-200 bg-surface object-cover', shape, SIZES[size], className)}
      />
    );
  }
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center font-semibold ring-1 ring-inset',
        toneOf((name || '').trim()),
        shape,
        SIZES[size],
        className,
      )}
    >
      {initialsOf(name, square)}
    </span>
  );
}
