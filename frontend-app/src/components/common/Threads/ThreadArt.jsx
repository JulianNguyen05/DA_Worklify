import React, { useId } from 'react';
import { cn } from '@/utils/cn';

const WIDTH = 900;
const HEIGHT = 320;
const COUNT = 44;
const PINCH = { x: 470, y: 176 };
const mix = (n) => { const s = Math.sin(n * 91.7 + 13.1) * 43758.5453; return s - Math.floor(s); };

/** Một sợi: xoè bên trái, thắt ở giữa, xoè rộng hơn bên phải. */
const PATHS = Array.from({ length: COUNT }, (_, i) => {
  const angle = mix(i) * Math.PI * 2;
  const reach = 0.35 + 0.65 * Math.sqrt(mix(i + 0.4));
  const from = 215 + Math.sin(angle) * 95 * reach;
  const to = 110 + Math.sin(angle + 2.6) * 210 * reach;
  const near = Math.sin(angle) * 5;
  const n = (v) => v.toFixed(1);
  return {
    d: `M-20 ${n(from)}C150 ${n(from + 20)} 300 ${n(PINCH.y + near * 3)} ${PINCH.x} ${n(PINCH.y + near)}S720 ${n(to + 40)} ${WIDTH + 20} ${n(to)}`,
    opacity: (0.25 + 0.6 * (Math.cos(angle) * 0.5 + 0.5)).toFixed(2),
  };
});

/** Bản tĩnh của chùm sợi (SVG) cho đầu trang và các khối nhỏ; sợi tự kéo ra khi trang mở. */
export default function ThreadArt({ className, align = 'xMax' }) {
  const id = useId();
  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio={`${align}YMid slice`} fill="none" aria-hidden="true" className={cn('thread-art pointer-events-none', className)}>
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" x2={WIDTH} y1="0" y2="0">
          <stop offset="0.1" stopColor="var(--thread-warm)" stopOpacity="0" />
          <stop offset="0.32" stopColor="var(--thread-warm)" />
          <stop offset="0.48" stopColor="var(--thread-warm)" />
          <stop offset="0.6" stopColor="var(--thread-cool)" />
        </linearGradient>
      </defs>
      {PATHS.map(({ d, opacity }, i) => (
        <path key={i} d={d} pathLength="1" stroke={`url(#${id})`} strokeWidth="1.2" opacity={opacity} style={{ animationDelay: `${(i % 11) * 28}ms` }} />
      ))}
    </svg>
  );
}
