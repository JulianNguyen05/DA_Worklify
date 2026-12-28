import React, { useCallback, useRef, useState } from 'react';
import { Outlet } from 'react-router-dom';
import Logo from '../../common/Logo';
import LanguageSwitcher from '../../common/LanguageSwitcher';
import ThemeSwitcher from '../../common/ThemeSwitcher';
import ThreadCanvas, { createThreadView } from '../../common/Threads/ThreadCanvas';
import { prefersReducedMotion } from '@/utils/motion';
import { tx } from "@/i18n";

/** Chùm sợi bên trái: kéo ra khi mở trang, rồi siết và nới chậm. */
function AuthThreads() {
  const view = useRef(createThreadView());
  const start = useRef(null);
  const place = useCallback((w, h) => {
    const now = performance.now();
    start.current ??= now;
    const t = (now - start.current) / 1000;
    const calm = prefersReducedMotion();
    Object.assign(view.current, {
      grow: calm ? 1 : 1 - (1 - Math.min(1, t / 2.2)) ** 3,
      tight: calm ? 0 : 0.28 - 0.28 * Math.cos(t * 0.35),
      twist: 1.6 + (calm ? 0 : 0.5 * Math.sin(t * 0.22)),
      pinch: [w * 0.52, h * 0.6],
      fan: [h * 0.26, h * 0.34, h * 0.74, h * 0.52],
    });
  }, []);
  return <ThreadCanvas view={view} onFrame={place} className="absolute inset-0" />;
}

export default function AuthLayout() {
  // Panel bên trái chỉ hiện từ lg: màn hình nhỏ hơn thì khỏi chạy WebGL
  const [wide] = useState(() => window.matchMedia?.('(min-width: 1024px)').matches);
  return (
    <div className="flex min-h-screen w-full bg-surface text-slate-900">
      {/* Panel thương hiệu (từ lg) */}
      <div className="relative hidden w-[48%] flex-col overflow-hidden border-r border-slate-200/80 bg-brand-50 p-12 dark:bg-band lg:flex">
        {wide && <AuthThreads />}
        <Logo className="relative self-start" />
        <h1 className="title-mask relative mt-[9vh] font-display text-5xl font-semibold leading-[1.1] tracking-tight xl:text-6xl xl:leading-[1.08]">
          <span className="block">{tx("Tìm đúng việc.")}<br />{tx("Tuyển đúng người.")}</span>
        </h1>
        <p className="relative mt-5 max-w-md text-base leading-relaxed text-slate-600">
          {tx("Worklify kết nối ứng viên và doanh nghiệp với công cụ đánh giá mức độ phù hợp dựa trên AI.")}
        </p>
        <div className="relative mt-auto flex items-center justify-between text-xs text-slate-500">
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
          <div className="rise-in w-full max-w-[420px] rounded-3xl border border-slate-200 bg-surface p-6 shadow-card sm:p-8 lg:border-0 lg:p-0 lg:shadow-none">
            <Outlet />
          </div>
        </div>
      </div>
    </div>
  );
}
