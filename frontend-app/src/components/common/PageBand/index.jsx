import React, { createContext, useContext } from 'react';
import { cn } from '@/utils/cn';

/** 'main': trang công khai và ứng viên, đầu trang là dải xanh đêm nối liền thanh trên. 'dashboard': đầu trang thường. */
export const ShellContext = createContext('dashboard');
export const useShell = () => useContext(ShellContext);

/** Nền của dải: tràn hết chiều ngang màn hình dù nằm trong khung giới hạn chiều rộng. */
function BandBackground({ overlap }) {
  return (
    <div
      aria-hidden="true"
      className={cn('ink-surface pointer-events-none absolute left-1/2 -top-40 -z-10 w-screen -translate-x-1/2 overflow-hidden', overlap ? '-bottom-16' : 'bottom-0')}
    >
      <span className="band-ring" />
    </div>
  );
}

/**
 * Dải đầu trang xanh đêm. Đặt làm phần tử đầu tiên trong khung của trang (trong MainLayout).
 * `overlap`: dải kéo dài xuống sau khối kế tiếp, dùng khi khối đó là hàng thẻ.
 */
export default function PageBand({ children, overlap = false, className }) {
  return (
    <div className={cn('dark home-stage relative pb-8 pt-2', overlap && 'pb-2', className)}>
      <BandBackground overlap={overlap} />
      {children}
    </div>
  );
}
