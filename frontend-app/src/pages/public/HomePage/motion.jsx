import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { animate, stagger } from 'animejs';

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp01 = (n) => Math.min(1, Math.max(0, n));

/** Chữ tách theo từ để trượt lên từ sau mép che. Đệm trên dưới để không cắt dấu tiếng Việt. */
export function RisingWords({ text }) {
  return text.split(' ').map((word, i) => (
    <React.Fragment key={i}>
      {i > 0 && ' '}
      <span className="-my-[0.18em] inline-block overflow-hidden py-[0.18em] align-bottom">
        <span data-word="" className="inline-block">{word}</span>
      </span>
    </React.Fragment>
  ));
}

/**
 * Khối nằm dưới màn hình đầu hiện dần khi cuộn tới: tiêu đề [data-rise] trượt lên từng từ,
 * [data-reveal] thì phần tử con vào lần lượt. Người dùng tắt chuyển động thì hiện ngay.
 */
export function useReveal(rootRef) {
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || prefersReducedMotion() || !('IntersectionObserver' in window)) return undefined;
    const blocks = [...root.querySelectorAll('[data-reveal], [data-rise]')].filter((el) => el.getBoundingClientRect().top > window.innerHeight);
    blocks.forEach((el) => { el.style.opacity = 0; });
    const running = [];
    const observer = new IntersectionObserver((entries) => entries.forEach(({ isIntersecting, target }) => {
      if (!isIntersecting) return;
      observer.unobserve(target);
      target.style.opacity = '';
      const rise = target.hasAttribute('data-rise');
      const items = rise ? [...target.querySelectorAll('[data-word]')] : [...target.children];
      running.push(animate(items, {
        ...(rise ? { translateY: { from: '110%' } } : { opacity: { from: 0 }, translateY: { from: 24 } }),
        duration: rise ? 900 : 700,
        ease: 'out(4)',
        delay: stagger(rise ? 55 : 80),
        onComplete: () => items.forEach((el) => { el.style.transform = ''; el.style.opacity = ''; }),
      }));
    }), { rootMargin: '0px 0px -12% 0px' });
    blocks.forEach((el) => observer.observe(el));
    return () => {
      observer.disconnect();
      running.forEach((a) => a.revert());
      blocks.forEach((el) => { el.style.opacity = ''; });
    };
  }, [rootRef]);
}

/**
 * Cảnh chạy theo vị trí cuộn. `build(el)` trả timeline của anime.js (autoplay: false), hook tua timeline tới đúng chỗ:
 * bắt đầu khi mép trên của khối vào màn hình, xong khi mép dưới lên tới `end` phần chiều cao màn hình.
 * Tắt chuyển động thì không dựng timeline: HTML gốc phải là trạng thái cuối của cảnh.
 */
export function useScrollScene(ref, build, end = 0.8) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return undefined;
    const timeline = build(el);
    timeline.init();
    const progress = () => {
      const { top, height } = el.getBoundingClientRect();
      const vh = window.innerHeight;
      return clamp01((vh * 0.9 - top) / (height + vh * (0.9 - end)));
    };
    const view = { t: progress() };
    const seek = () => timeline.seek(view.t * timeline.duration);
    let target = view.t;
    let follow = null;
    let frame = 0;
    const read = () => {
      frame = 0;
      const next = progress();
      if (next === target) return;
      target = next;
      follow?.cancel();
      follow = animate(view, { t: next, duration: 500, ease: 'out(3)', onUpdate: seek });
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(read); };
    seek();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      follow?.cancel();
      timeline.revert();
    };
  }, [ref, build, end]);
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
