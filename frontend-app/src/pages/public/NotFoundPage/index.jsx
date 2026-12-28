import React from 'react';
import { Link } from 'react-router-dom';
import Logo from '@/components/common/Logo';
import ThreadArt from '@/components/common/Threads/ThreadArt';
import { buttonClasses } from '@/components/common/Button';
import { tx } from "@/i18n";

export default function NotFoundPage() {
  return (
    <div className="relative isolate flex min-h-screen flex-col overflow-hidden bg-band px-6 py-6 text-slate-900">
      <ThreadArt align="xMid" className="absolute inset-x-0 -bottom-[8vh] -z-10 h-[46vh] w-full" />
      <Logo className="self-start" />
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center pb-[30vh] pt-8">
        <p className="title-mask font-display text-[clamp(7rem,26vw,18rem)] font-bold leading-[0.85] tracking-tighter" aria-hidden="true">
          <span className="block">404</span>
        </p>
        <h1 className="mt-8 font-display text-2xl font-semibold tracking-tight sm:text-4xl">{tx("Ôi không! Không tìm thấy trang này.")}</h1>
        <p className="mt-3 max-w-xl text-slate-600">{tx("Trang bạn đang tìm kiếm có thể đã bị xóa hoặc đường dẫn không chính xác.")}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/" className={buttonClasses({ size: 'lg' })}>{tx("Quay lại Trang Chủ")}</Link>
          <Link to="/jobs" className={buttonClasses({ variant: 'outline', size: 'lg' })}>{tx("Tìm việc làm")}</Link>
        </div>
      </div>
    </div>
  );
}
