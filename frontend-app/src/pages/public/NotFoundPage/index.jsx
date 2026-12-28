import React from 'react';
import { Link } from 'react-router-dom';
import Logo from '@/components/common/Logo';
import { buttonClasses } from '@/components/common/Button';
import { tx } from "@/i18n";

export default function NotFoundPage() {
  return (
    <div className="dark home-stage ink-surface relative flex min-h-screen flex-col overflow-hidden px-6 py-6">
      <span className="band-ring" aria-hidden="true" />
      <Logo className="relative" />
      <div className="relative mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center py-12">
        <p className="title-mask font-display text-[clamp(6rem,24vw,15rem)] font-extrabold leading-none tracking-tighter text-slate-900" aria-hidden="true">
          <span className="block">404</span>
        </p>
        <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{tx("Ôi không! Không tìm thấy trang này.")}</h1>
        <p className="mt-2 max-w-xl text-slate-600">{tx("Trang bạn đang tìm kiếm có thể đã bị xóa hoặc đường dẫn không chính xác.")}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/" className={buttonClasses({ size: 'lg' })}>{tx("Quay lại Trang Chủ")}</Link>
          <Link to="/jobs" className={buttonClasses({ variant: 'outline', size: 'lg' })}>{tx("Tìm việc làm")}</Link>
        </div>
      </div>
    </div>
  );
}
