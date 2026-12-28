import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { animate, stagger } from 'animejs';

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Các khối [data-reveal] nằm dưới màn hình đầu hiện dần khi cuộn tới, phần tử con vào lần lượt.
 * Khối đang trong màn hình, hoặc người dùng tắt chuyển động, thì hiện ngay.
 */
export function useReveal(rootRef, enabled) {
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!enabled || !root || prefersReducedMotion() || !('IntersectionObserver' in window)) return undefined;
    const blocks = [...root.querySelectorAll('[data-reveal]')].filter((el) => el.getBoundingClientRect().top > window.innerHeight);
    blocks.forEach((el) => { el.style.opacity = 0; });
    const running = [];
    const observer = new IntersectionObserver((entries) => entries.forEach(({ isIntersecting, target }) => {
      if (!isIntersecting) return;
      observer.unobserve(target);
      target.style.opacity = '';
      const items = [...target.children];
      items.forEach((el) => { el.style.transition = 'none'; }); // hiệu ứng hover của thẻ làm chuyển động bị trễ
      running.push(animate(items, {
        opacity: { from: 0 },
        translateY: { from: 32 },
        duration: 700,
        ease: 'out(4)',
        delay: stagger(70),
        onComplete: () => items.forEach((el) => { el.style.transition = ''; el.style.transform = ''; el.style.opacity = ''; }),
      }));
    }), { rootMargin: '0px 0px -12% 0px' });
    blocks.forEach((el) => observer.observe(el));
    return () => {
      observer.disconnect();
      running.forEach((a) => a.revert());
      blocks.forEach((el) => { el.style.opacity = ''; });
    };
  }, [rootRef, enabled]);
}

/** Số chạy từ 0 tới giá trị thật khi có dữ liệu. */
export function CountUp({ value }) {
  const ref = useRef(null);
  useEffect(() => {
    if (value == null) return undefined;
    if (prefersReducedMotion()) { ref.current.textContent = value; return undefined; }
    const state = { n: 0 };
    const run = animate(state, {
      n: value, duration: 1400, ease: 'out(4)',
      onUpdate: () => { if (ref.current) ref.current.textContent = Math.round(state.n); },
    });
    return () => run.cancel();
  }, [value]);
  return <span ref={ref}>—</span>;
}
