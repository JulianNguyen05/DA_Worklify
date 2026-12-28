import React, { Suspense, lazy, useState } from 'react';
import { Outlet } from 'react-router-dom';
import Logo from '../../common/Logo';
import LanguageSwitcher from '../../common/LanguageSwitcher';
import ThemeSwitcher from '../../common/ThemeSwitcher';
import { tx } from "@/i18n";

const DialLoop = lazy(() => import('./DialLoop'));

export default function AuthLayout() {
  // Panel bên trái chỉ hiện từ lg: màn hình nhỏ hơn thì khỏi tải đồng hồ
  const [wide] = useState(() => window.matchMedia?.('(min-width: 1024px)').matches);
  return (
    <div className="flex min-h-screen w-full bg-surface text-slate-900">
      {/* Panel thương hiệu (từ lg) */}
      <div className="relative hidden w-[44%] max-w-[640px] flex-col justify-between overflow-hidden p-12 text-white lg:flex dark home-stage ink-surface">
        <Logo inverted className="relative" />

        <div className="relative">
          <h1 className="title-mask font-display text-4xl font-bold leading-tight tracking-tight xl:text-5xl xl:leading-tight">
            <span className="block">
              {tx("Tìm đúng việc.")} <br />
              <span className="text-accent-400">{tx("Tuyển đúng người.")}</span>
            </span>
          </h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-slate-600">
            {tx("Worklify kết nối ứng viên và doanh nghiệp với công cụ đánh giá mức độ phù hợp dựa trên AI.")}
          </p>
          <div className="theme-light mx-auto mt-8 aspect-[760/680] w-full max-w-[min(30rem,52vh)]">
            {wide && <Suspense fallback={null}><DialLoop /></Suspense>}
          </div>
          <p className="mt-3 text-center text-xs text-slate-500">{tx("Ví dụ minh hoạ")}</p>
        </div>

        <div className="relative flex items-center justify-between text-xs text-slate-500">
          <span>&copy; {new Date().getFullYear()} Worklify</span>
          <span>{tx("Đồ án môn học")}</span>
        </div>
      </div>

      {/* Khu vực form */}
      <div className="flex flex-1 flex-col bg-slate-50 lg:bg-surface">
        <div className="flex h-16 items-center justify-between px-6">
          <Logo className="lg:invisible" />
          <div className="flex items-center gap-2">
            <ThemeSwitcher />
            <LanguageSwitcher />
          </div>
        </div>
        <div className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6 lg:py-12">
          <div className="rise-in w-full max-w-[420px] rounded-2xl border border-slate-200 bg-surface p-6 shadow-card sm:p-8 lg:border-0 lg:p-0 lg:shadow-none">
            <Outlet />
          </div>
        </div>
      </div>
    </div>
  );
}
