import React, { useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { animate, createAnimatable, stagger } from 'animejs';
import { ArrowDown, ArrowRight, Sparkles } from 'lucide-react';
import { buttonClasses } from '@/components/common/Button';
import { tx } from '@/i18n';
import JobSearchForm, { PopularKeywords } from './JobSearchForm';
import MatchDial from './MatchDial';
import { EXAMPLES, stepProgress } from './dialState';
import { CountUp, prefersReducedMotion } from './motion';

const STEPS = [
  { title: tx("Tạo hồ sơ"), desc: tx("Khai báo kinh nghiệm, kỹ năng, dự án một lần — dùng lại cho mọi CV.") },
  { title: tx("Xem mức độ phù hợp"), desc: tx("AI chấm điểm hồ sơ của bạn với từng tin tuyển dụng và chỉ ra kỹ năng còn thiếu.") },
  { title: tx("Biết nên học gì"), desc: tx("Bản đồ kỹ năng cho biết học thêm kỹ năng nào thì điểm tăng bao nhiêu và mở ra thêm việc nào.") },
  { title: tx("Ứng tuyển & theo dõi"), desc: tx("Nộp CV trong vài giây và theo dõi trạng thái đơn ngay trên bảng điều khiển.") },
];
const TITLE = [tx("Tìm công việc"), tx("thật sự phù hợp"), tx("với bạn")];

/**
 * Đầu trang chủ cho khách chưa đăng nhập: đồng hồ chấm điểm đứng yên bên phải, cuộn qua từng bước thì đồng hồ diễn bước đó.
 * Màn hình nhỏ: đồng hồ nằm dưới phần giới thiệu và dính ở trên trong lúc cuộn các bước.
 */
export default function GuestIntro({ counts }) {
  const root = useRef(null);
  const dial = useRef(null);
  const tilt = useRef(null);

  useLayoutEffect(() => {
    const section = root.current;
    const panels = [...section.querySelectorAll('[data-panel]')];
    const steps = panels.slice(1);
    const calm = prefersReducedMotion();
    const wide = window.matchMedia('(min-width: 64rem)');
    const view = { p: 0 };
    const demo = { index: 0, score: calm ? EXAMPLES[0].score : 0 };
    const running = new Set();
    const run = (...args) => { const a = animate(...args); running.add(a); return a; };
    let follow = null;
    let frame = 0;
    let timer = 0;
    let target = -1;
    let active = 0;
    let visible = true;

    const paint = () => dial.current?.paint(view.p, { title: EXAMPLES[demo.index].title, score: demo.score });

    const read = () => {
      frame = 0;
      const top = 64; // thanh điều hướng
      const covered = wide.matches ? top : tilt.current.parentElement.getBoundingClientRect().height + top;
      const line = (covered + window.innerHeight) / 2;
      const centers = panels.map((el) => { const r = el.getBoundingClientRect(); return r.top + r.height / 2; });
      // Màn hình thấp hơn phần giới thiệu: tâm của nó nằm dưới vạch, vẫn tính là đang ở đầu trang
      const p = stepProgress(centers, line);
      const next = calm ? Math.round(p) : p;
      const step = Math.round(p);
      steps.forEach((el, i) => { el.dataset.active = String(i + 1 === step); });
      if (step !== active) {
        active = step;
        if (!calm && visible) dial.current?.ripple();
      }
      if (next === target) return;
      target = next;
      follow?.cancel();
      if (calm) { view.p = next; paint(); return; }
      follow = animate(view, { p: next, duration: 450, ease: 'out(3)', onUpdate: paint });
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(read); };

    // Ở đầu trang, đồng hồ lần lượt chấm vài công việc ví dụ
    const playExample = () => {
      timer = 0;
      if (!visible || view.p > 0.5) { timer = setTimeout(playExample, 600); return; }
      dial.current?.ripple();
      run(demo, {
        score: EXAMPLES[demo.index].score, duration: 1500, ease: 'inOut(3)', onUpdate: paint,
        onComplete: (a) => {
          running.delete(a);
          // Về 0 rồi mới đổi tên việc, để không có lúc nào tên việc này đi với điểm của việc kia
          timer = setTimeout(() => run(demo, {
            score: 0, duration: 500, ease: 'in(2)', onUpdate: paint,
            onComplete: (back) => { running.delete(back); demo.index = (demo.index + 1) % EXAMPLES.length; playExample(); },
          }), 2400);
        },
      });
    };

    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    observer.observe(section);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    read();
    paint();

    let onMove;
    if (!calm) {
      run(section.querySelectorAll('[data-word]'), { translateY: { from: '110%' }, duration: 900, ease: 'out(4)', delay: stagger(60, { start: 80 }) });
      run(section.querySelectorAll('[data-intro]'), { opacity: { from: 0 }, translateY: { from: 18 }, duration: 700, ease: 'out(3)', delay: stagger(80, { start: 420 }) });
      run(section.querySelectorAll('[data-base-tick]'), { opacity: { from: 0 }, duration: 260, ease: 'linear', delay: stagger(9) });
      run(tilt.current, { scale: { from: 0.86 }, opacity: { from: 0 }, duration: 1100, ease: 'out(4)' });
      timer = setTimeout(playExample, 700);

      if (window.matchMedia('(hover: hover)').matches) {
        const lean = createAnimatable(tilt.current, { rotateX: 700, rotateY: 700, ease: 'out(3)' });
        onMove = (e) => {
          lean.rotateY((e.clientX / window.innerWidth - 0.5) * 16);
          lean.rotateX((0.5 - e.clientY / window.innerHeight) * 12);
        };
        section.addEventListener('pointermove', onMove);
        running.add(lean);
      }
    }

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (onMove) section.removeEventListener('pointermove', onMove);
      follow?.cancel();
      running.forEach((a) => a.revert());
    };
  }, []);

  return (
    <section ref={root} className="theme-light relative bg-slate-950 text-white">
      <div className="pointer-events-none absolute inset-0 hidden overflow-hidden lg:block" aria-hidden="true">
        <div className="absolute inset-y-0 right-0 w-2/3 bg-[radial-gradient(ellipse_60%_26%_at_60%_12%,color-mix(in_oklab,var(--color-brand-600)_34%,transparent),transparent)]" />
        <div className="absolute inset-y-0 right-0 w-2/3 bg-[radial-gradient(ellipse_55%_24%_at_60%_78%,color-mix(in_oklab,var(--color-accent-500)_22%,transparent),transparent)]" />
      </div>

      <div className="page-container relative lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] lg:gap-x-8">
        <div data-panel="" className="flex flex-col justify-center py-14 lg:min-h-[calc(100svh-4rem)] lg:py-10">
          <p data-intro="" className="inline-flex items-center gap-2 self-start rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-brand-200">
            <Sparkles className="h-3.5 w-3.5" /> {tx("Chấm điểm mức độ phù hợp CV bằng AI")}
          </p>
          <h1 className="mt-5 font-display text-[2.6rem] font-bold leading-[1.12] tracking-tight sm:text-6xl" aria-label={TITLE.join(' ')}>
            {TITLE.map((line, i) => (
              <span key={line} aria-hidden="true" className={i === 1 ? 'block text-accent-400' : 'block'}>
                {line.split(' ').map((word, k) => (
                  <React.Fragment key={k}>
                    {k > 0 && ' '}
                    {/* Chừa đệm trên dưới để không cắt dấu tiếng Việt */}
                    <span className="-my-[0.18em] inline-block overflow-hidden py-[0.18em] align-bottom"><span data-word="" className="inline-block">{word}</span></span>
                  </React.Fragment>
                ))}
              </span>
            ))}
          </h1>
          <p data-intro="" className="mt-5 max-w-lg text-base leading-relaxed text-slate-300 sm:text-lg">
            {tx("Worklify kết nối ứng viên với doanh nghiệp đã xác minh, và cho bạn biết hồ sơ khớp bao nhiêu với từng vị trí trước khi ứng tuyển.")}
          </p>
          <div data-intro="" className="mt-7 max-w-xl"><JobSearchForm split /></div>
          <div data-intro="">
            <PopularKeywords className="mt-4 [&>span]:text-slate-300" chipClassName="border-white/15 text-slate-200 hover:border-accent-400 hover:text-white" />
          </div>
          <dl data-intro="" className="mt-7 flex gap-10">
            {[[counts.jobs, tx("Việc làm đang mở")], [counts.companies, tx("Doanh nghiệp đã xác minh")]].map(([value, label]) => (
              <div key={label} className="flex flex-col-reverse">
                <dt className="text-sm text-slate-300">{label}</dt>
                <dd className="font-display text-3xl font-bold tabular-nums"><CountUp value={value} /></dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="sticky top-16 z-10 -mx-4 h-[44svh] bg-slate-950 px-4 sm:-mx-6 sm:px-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mx-0 lg:h-[calc(100svh-4rem)] lg:bg-transparent lg:px-0" style={{ perspective: '1100px' }}>
          <div ref={tilt} className="h-full py-2 lg:py-8"><MatchDial ref={dial} /></div>
          <p className="absolute inset-x-0 bottom-1 text-center text-xs text-slate-400 lg:bottom-5">{tx("Ví dụ minh hoạ")}</p>
        </div>

        <ol className="lg:col-start-1" aria-label={tx("Quy trình")}>
          {STEPS.map(({ title, desc }, i) => (
            <li
              key={title}
              data-panel=""
              data-active="false"
              className="flex min-h-[48svh] flex-col justify-center opacity-35 transition-opacity duration-500 focus-within:opacity-100 data-[active=true]:opacity-100 lg:min-h-[88svh]"
            >
              <p className="text-sm font-semibold text-accent-400">{tx("Bước {{n}}", { n: i + 1 })}</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-5xl sm:leading-tight">{title}</h2>
              <p className="mt-4 max-w-md text-base leading-relaxed text-slate-300 sm:text-lg">{desc}</p>
              {i === STEPS.length - 1 && (
                <Link to="/auth/register" className={buttonClasses({ size: 'lg', className: 'mt-7 self-start bg-white text-slate-900 hover:bg-slate-100' })}>
                  {tx("Tạo tài khoản miễn phí")} <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </li>
          ))}
        </ol>
      </div>

      <p className="pointer-events-none absolute left-1/2 top-[calc(100svh-7rem)] hidden -translate-x-1/2 items-center gap-2 text-sm text-slate-400 lg:flex" aria-hidden="true">
        <ArrowDown className="h-4 w-4 motion-safe:animate-bounce" /> {tx("Cuộn để xem")}
      </p>
    </section>
  );
}
