import React, { useLayoutEffect, useRef } from 'react';
import { cn } from '@/utils/cn';

/**
 * Nền trượt tới mục đang chọn. Đặt làm con đầu tiên của khung `relative`; mục đang chọn có data-active="true"
 * và nằm trên nền này (`relative`). `line`: chỉ là gạch chân 2px dưới mục.
 */
export default function ActivePill({ value, line = false, className }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const pill = ref.current;
    const box = pill.parentElement;
    const place = (animate) => {
      const item = box.querySelector('[data-active="true"]');
      pill.style.opacity = item && item.offsetWidth ? 1 : 0;
      if (!item) return;
      const a = item.getBoundingClientRect();
      const b = box.getBoundingClientRect();
      const x = a.left - b.left - box.clientLeft + box.scrollLeft;
      const y = a.top - b.top - box.clientTop + box.scrollTop;
      if (!animate) pill.style.transition = 'none';
      pill.style.width = `${a.width}px`;
      pill.style.height = line ? '2px' : `${a.height}px`;
      pill.style.transform = `translate(${x}px, ${line ? y + a.height - 2 : y}px)`;
      if (!animate) {
        pill.getBoundingClientRect(); // chốt vị trí đầu trước khi bật lại transition
        pill.style.transition = '';
      }
    };
    place(pill.dataset.placed === 'true');
    pill.dataset.placed = 'true';
    // Đổi cỡ cửa sổ, tải xong phông chữ, thêm số đếm vào tab: đặt lại ngay, không trượt
    if (typeof ResizeObserver === 'undefined') return undefined;
    let first = true;
    const observer = new ResizeObserver(() => { if (first) first = false; else place(false); });
    observer.observe(box);
    [...box.querySelectorAll('[data-active]')].forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [value, line]);
  return (
    <span
      ref={ref}
      aria-hidden="true"
      className={cn('pointer-events-none absolute left-0 top-0 opacity-0 transition-[transform,width,height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]', className)}
    />
  );
}
