import React, { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '@/utils/motion';

const DURATION = 900;
const easeOut = (t) => 1 - (1 - t) ** 4;

/**
 * Số chạy từ giá trị cũ (lần đầu là 0) tới giá trị mới. Giá trị không phải số ("6/100", "–") thì hiện nguyên.
 * React luôn render giá trị thật; hiệu ứng chỉ sửa chữ trong lúc chạy nên dừng giữa chừng vẫn đúng.
 */
export default function CountUp({ value }) {
  const ref = useRef(null);
  const previous = useRef(0);
  const number = typeof value === 'number' ? value : null;

  useEffect(() => {
    if (number === null || !Number.isFinite(number)) return undefined;
    const from = previous.current;
    previous.current = number;
    if (from === number || prefersReducedMotion()) return undefined;
    const digits = Number.isInteger(number) ? 0 : 1;
    const start = performance.now();
    let frame = 0;
    const step = (now) => {
      const t = Math.min(1, Math.max(0, now - start) / DURATION);
      if (ref.current) ref.current.textContent = t < 1 ? (from + (number - from) * easeOut(t)).toFixed(digits) : String(number);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    step(start);
    return () => {
      cancelAnimationFrame(frame);
      if (ref.current) ref.current.textContent = String(number);
    };
  }, [number]);

  return <span ref={ref}>{value}</span>;
}
