import React from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/utils/cn';

/** Logo Worklify: chữ W ghép từ hai sợi, cam (người tìm việc) và xanh (việc làm), vắt qua nhau ở giữa. Giống public/favicon.svg. */
export default function Logo({ to = '/', compact = false, className, onClick }) {
  return (
    <Link to={to} onClick={onClick} className={cn('group inline-flex items-center gap-2', className)} aria-label="Worklify">
      <svg viewBox="0 0 36 28" fill="none" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" className="h-7 w-9" aria-hidden="true">
        <path d="M14 5L23.5 23L33 5" stroke="var(--thread-cool)" className="transition-transform duration-300 group-hover:translate-x-[1.5px]" />
        <path d="M3 5L12.5 23L22 5" stroke="var(--thread-warm)" className="transition-transform duration-300 group-hover:-translate-x-[1.5px]" />
      </svg>
      {!compact && <span className="font-display text-xl font-semibold tracking-tight text-slate-900">Worklify</span>}
    </Link>
  );
}
