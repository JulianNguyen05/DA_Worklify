import React, { createContext, useContext } from 'react';
import { cn } from '@/utils/cn';
import ThreadArt from '../Threads/ThreadArt';

/** 'main': trang công khai và ứng viên, đầu trang là dải nối liền thanh trên. 'dashboard': đầu trang thường. */
export const ShellContext = createContext('dashboard');
export const useShell = () => useContext(ShellContext);

/**
 * Dải đầu trang: nền trắng (tối: xanh đêm) nối liền thanh trên, chùm sợi ở nửa phải. Đặt làm phần tử đầu tiên
 * trong khung của trang (trong MainLayout). `overlap`: dải kéo dài xuống sau khối kế tiếp, dùng khi khối đó là hàng thẻ.
 * `art={false}` khi bên phải của đầu trang đã có nhiều nội dung.
 */
export default function PageBand({ children, overlap = false, art = true, className }) {
  return (
    <div className={cn('relative pb-10 pt-4', overlap && 'pb-4', className)}>
      <div
        aria-hidden="true"
        className={cn('pointer-events-none absolute left-1/2 -top-40 -z-10 w-screen -translate-x-1/2 overflow-hidden bg-band', overlap ? '-bottom-16' : 'bottom-0 border-b border-slate-200/80')}
      >
        {art && <ThreadArt className="absolute bottom-0 right-0 top-32 hidden h-[calc(100%-8rem)] w-1/2 opacity-80 md:block" />}
      </div>
      {children}
    </div>
  );
}
