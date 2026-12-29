import React, { useCallback, useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { animate, stagger } from 'animejs';
import { ArrowRight } from 'lucide-react';
import { buttonClasses } from '@/components/common/Button';
import ThreadCanvas, { createThreadView } from '@/components/common/Threads/ThreadCanvas';
import { tx } from '@/i18n';
import JobSearchForm, { PopularKeywords } from './JobSearchForm';
import { KNOWN, RIGHT_ROW, nearestStop, threadStory } from './threadStory';
import { CvSheets, JobCard, ProfileCard } from './StoryCards';
import { CountUp, RisingWords, prefersReducedMotion } from './motion';

const NAV_HEIGHT = 64;
const STEPS = [
  { title: tx("Tạo hồ sơ"), desc: tx("Khai báo kinh nghiệm, kỹ năng, dự án một lần — dùng lại cho mọi CV.") },
  { title: tx("Xem mức độ phù hợp"), desc: tx("AI chấm điểm hồ sơ của bạn với từng tin tuyển dụng và chỉ ra kỹ năng còn thiếu.") },
  { title: tx("Biết nên học gì"), desc: tx("Bản đồ kỹ năng cho biết học thêm kỹ năng nào thì điểm tăng bao nhiêu và mở ra thêm việc nào.") },
  { title: tx("Ứng tuyển & theo dõi"), desc: tx("Nộp CV trong vài giây và theo dõi trạng thái đơn ngay trên bảng điều khiển.") },
];
const TITLE = tx("Tìm công việc thật sự phù hợp với bạn");

const show = (el, amount, shift = 0) => {
  el.style.opacity = amount;
  el.style.visibility = amount < 0.02 ? 'hidden' : 'visible';
  el.style.transform = shift ? `translateY(${shift}px)` : '';
};

/**
 * Đầu trang chủ cho khách: khung đứng yên, cuộn thì chùm sợi rút lại thành thẻ hồ sơ (một hồ sơ, nhiều CV), rồi từng bó sợi
 * nối kỹ năng trong hồ sơ với yêu cầu của tin. Hàng chưa có sợi là kỹ năng còn thiếu. Vị trí cuộn quyết định mọi thứ (threadStory), nên cuộn ngược là chạy ngược.
 */
export default function GuestIntro({ counts }) {
  const section = useRef(null);
  const stage = useRef(null);
  const view = useRef(createThreadView());
  const state = useRef({ p: 0, grow: 0 });

  // Chạy trước mỗi khung hình của canvas: đặt chùm sợi theo khung nhìn và vị trí cuộn
  const place = useCallback((w, h) => {
    const { p, grow } = state.current;
    const s = threadStory(p);
    const wide = w >= 1024;
    const grid = stage.current.querySelector('[data-grid]');
    // Chùm sợi nằm trong khoảng trống dưới lời giới thiệu, màn hình thấp thì hẹp lại chứ không đè lên chữ
    const top = Math.min(stage.current.querySelector('[data-hero]').offsetHeight, h * 0.82);
    const free = h - top;
    // Sợi nối đi từ mép phải thẻ hồ sơ sang mép trái thẻ tin (đo theo bố cục, không tính phần dịch chuyển khi thẻ hiện ra)
    const profile = grid.querySelector('[data-profile]');
    const job = grid.querySelector('[data-job]');
    const list = profile.querySelector('[data-rows]');
    const gap = list.offsetHeight / list.children.length;
    const middle = [grid.offsetLeft + grid.offsetWidth / 2, grid.offsetTop + grid.offsetHeight / 2];
    const towards = (from) => from.map((n, i) => n + (middle[i] - n) * s.rows);
    Object.assign(view.current, {
      grow,
      rows: s.rows,
      tight: s.tight,
      twist: 1.5 + p * 4,
      links: s.links,
      width: wide ? 1.1 : s.rows < 1 ? 0.85 : 0.55, // khoảng nối trên điện thoại rất ngắn, sợi dày sẽ dồn thành vệt trắng
      pinch: towards(wide ? [w * 0.62, top + free * 0.32] : [w * 0.5, top + free * 0.5]),
      fan: wide ? [free * 0.42, h * 0.42, top + free * 0.68, h * 0.42] : [free * 0.34, free * 0.42, top + free * 0.6, top + free * 0.42],
      hub: [middle[1], w >= 640 ? 0.8 : 0], // mọi sợi đều chạy qua vòng điểm; điện thoại không có vòng ở giữa
      grid: [
        grid.offsetLeft + profile.offsetLeft + profile.offsetWidth,
        grid.offsetLeft + job.offsetLeft,
        grid.offsetTop + profile.offsetTop + list.offsetTop + gap / 2,
        gap,
      ],
    });
  }, []);

  useLayoutEffect(() => {
    const root = stage.current;
    const pick = (name) => [...root.querySelectorAll(`[data-${name}]`)];
    const [hero] = pick('hero');
    const [grid] = pick('grid');
    const [profile] = pick('profile');
    const [job] = pick('job');
    const [sheets] = pick('sheets');
    const papers = pick('sheet');
    const [score] = pick('score');
    const [number] = pick('number');
    const [ring] = pick('ring');
    const captions = pick('caption');
    const rows = pick('row');
    const needs = pick('need');
    const calm = prefersReducedMotion();
    const current = state.current;
    let target = -1;
    let follow = null;
    let frame = 0;

    const paint = () => {
      const s = threadStory(current.p);
      show(hero, s.hero, (s.hero - 1) * 70);
      show(grid, s.profile);
      show(profile, s.profile, (1 - s.profile) * 48);
      rows.forEach((el, i) => {
        el.dataset.on = String(s.own[i] > 0.5);
        // Ô "Thêm kỹ năng" tan hết rồi tên kỹ năng mới hiện, không chồng chữ lên nhau
        const shown = Math.max(0, s.own[i] * 2 - 1);
        el.querySelectorAll('[data-own]').forEach((part) => show(part, shown, (1 - shown) * 10));
        el.querySelectorAll('[data-slot]').forEach((part) => show(part, Math.max(0, 1 - s.own[i] * 2)));
      });
      show(sheets, s.sheets);
      papers.forEach((el, i) => {
        // Các tờ CV xoè ra từ phía thẻ hồ sơ
        el.style.transform = `translateX(${(s.sheets - 1) * (60 + i * 70)}px) rotate(${(i - 1) * 5 * s.sheets}deg)`;
      });
      show(job, s.job);
      job.style.transform = `translateX(${(1 - s.job) * 80}px)`;
      job.dataset.applied = String(s.step === 3);
      needs.forEach((el, row) => {
        const i = RIGHT_ROW.indexOf(row);
        el.dataset.state = s.links[i] > 0.95 ? 'met' : i >= KNOWN && s.links[KNOWN - 1] > 0.5 ? 'missing' : 'idle';
      });
      show(score, s.scoreShown);
      number.textContent = s.score;
      ring.style.strokeDashoffset = 100 - s.score;
      captions.forEach((el, i) => { el.dataset.active = String(i === s.step); });
    };
    const read = () => {
      frame = 0;
      const { top, height } = section.current.getBoundingClientRect();
      const raw = Math.min(1, Math.max(0, (NAV_HEIGHT - top) / (height - root.offsetHeight)));
      const next = calm ? nearestStop(raw) : raw;
      if (next === target) return;
      target = next;
      follow?.cancel();
      if (calm) { current.p = next; paint(); return; }
      follow = animate(current, { p: next, duration: 600, ease: 'out(3)', onUpdate: paint });
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(read); };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    paint();
    read();

    const running = [];
    if (calm) current.grow = 1;
    else {
      running.push(
        animate(current, { grow: [0, 1], duration: 2200, ease: 'inOut(2)' }),
        animate(hero.querySelectorAll('[data-word]'), { translateY: { from: '110%' }, duration: 1000, ease: 'out(4)', delay: stagger(55, { start: 100 }) }),
        animate(hero.querySelectorAll('[data-intro]'), { opacity: { from: 0 }, translateY: { from: 18 }, duration: 800, ease: 'out(3)', delay: stagger(90, { start: 500 }) }),
      );
    }
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      follow?.cancel();
      running.forEach((a) => a.revert());
    };
  }, []);

  return (
    <section ref={section} className="relative h-[560svh] bg-band">
      <div ref={stage} className="sticky top-16 h-[calc(100svh-4rem)] min-h-[34rem] overflow-hidden">
        <ThreadCanvas view={view} onFrame={place} count={300} className="absolute inset-0" />

        <div data-hero="" className="page-container absolute inset-x-0 top-0 pt-8 sm:pt-12 lg:pt-[max(2.5rem,7svh)]">
          <h1 className="max-w-[18ch] font-display text-[2.5rem] font-semibold leading-[1.08] tracking-tight sm:text-6xl lg:text-[clamp(3.25rem,min(5.6vw,10svh),5.75rem)] lg:leading-[1.04]" aria-label={TITLE}>
            <span aria-hidden="true"><RisingWords text={TITLE} /></span>
          </h1>
          <p data-intro="" className="mt-5 max-w-lg text-base leading-relaxed text-slate-600 sm:text-lg">
            {tx("Worklify kết nối ứng viên với doanh nghiệp đã xác minh, và cho bạn biết hồ sơ khớp bao nhiêu với từng vị trí trước khi ứng tuyển.")}
          </p>
          <div data-intro="" className="mt-7 max-w-2xl"><JobSearchForm /></div>
          <div data-intro="" className="hidden sm:block [@media(max-height:46rem)]:hidden">
            <PopularKeywords className="mt-4" chipClassName="border-slate-300 bg-band text-slate-700 hover:border-brand-500 hover:text-brand-700" />
          </div>
          <dl data-intro="" className="mt-6 flex gap-8 text-sm text-slate-600 [@media(max-height:46rem)]:hidden">
            {[[counts.jobs, tx("Việc làm đang mở")], [counts.companies, tx("Doanh nghiệp đã xác minh")]].map(([value, label]) => (
              <div key={label} className="flex flex-row-reverse items-baseline gap-2">
                <dt>{label}</dt>
                <dd className="font-display text-xl font-semibold tabular-nums text-slate-900"><CountUp value={value} /></dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="page-container pointer-events-none absolute inset-x-0 top-0 h-[36%]">
          {STEPS.map(({ title, desc }, i) => (
            <div
              key={title}
              data-caption=""
              data-active="false"
              className="pointer-events-auto invisible absolute left-4 right-4 top-8 translate-y-6 opacity-0 transition-[opacity,transform,visibility] duration-500 ease-out data-[active=true]:visible data-[active=true]:translate-y-0 data-[active=true]:opacity-100 sm:left-6 lg:left-8 lg:top-[7svh]"
            >
              <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-5xl sm:leading-tight lg:text-6xl lg:leading-[1.08]">{title}</h2>
              <p className="mt-3 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">{desc}</p>
              {i === STEPS.length - 1 && (
                <Link to="/auth/register" className={buttonClasses({ size: 'lg', className: 'mt-5 [@media(min-width:64rem)_and_(max-height:46rem)]:absolute [@media(min-width:64rem)_and_(max-height:46rem)]:right-0 [@media(min-width:64rem)_and_(max-height:46rem)]:top-0 [@media(min-width:64rem)_and_(max-height:46rem)]:mt-1' })}>
                  {tx("Tạo tài khoản miễn phí")} <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </div>
          ))}
        </div>

        <div
          data-grid=""
          className="absolute bottom-[9%] left-4 right-4 top-[46%] flex justify-between sm:left-6 sm:right-6 lg:left-[max(2rem,calc(50%-38rem))] lg:right-[max(2rem,calc(50%-38rem))] lg:top-[42%]"
          style={{ visibility: 'hidden' }}
        >
          <ProfileCard />
          <CvSheets />
          <JobCard />
          {/* Màn hình rộng: vòng điểm là chỗ các sợi chạy qua phía sau; điện thoại: chỉ số điểm, nằm trên hai thẻ */}
          <div
            data-score=""
            className="pointer-events-none absolute -top-24 right-0 text-right sm:inset-0 sm:m-auto sm:grid sm:h-40 sm:w-40 sm:content-center sm:rounded-full sm:bg-band sm:text-center lg:h-60 lg:w-60 [@media(max-height:46rem)]:lg:h-48 [@media(max-height:46rem)]:lg:w-48"
            style={{ visibility: 'hidden' }}
          >
            <svg viewBox="0 0 100 100" className="absolute inset-0 hidden h-full w-full -rotate-90 sm:block" fill="none" strokeWidth="4" aria-hidden="true">
              <defs>
                <linearGradient id="story-ring" x1="0" y1="1" x2="0" y2="0">
                  <stop offset="0" style={{ stopColor: 'var(--thread-warm)' }} />
                  <stop offset="1" style={{ stopColor: 'var(--thread-cool)' }} />
                </linearGradient>
              </defs>
              <circle cx="50" cy="50" r="47" className="stroke-slate-200" />
              <circle data-ring="" cx="50" cy="50" r="47" stroke="url(#story-ring)" pathLength="100" strokeDasharray="100" strokeDashoffset="100" />
            </svg>
            <p>
              <span data-number="" className="block font-display text-5xl font-semibold leading-none tracking-tighter tabular-nums sm:text-6xl lg:text-[5.5rem] [@media(max-height:46rem)]:lg:text-7xl">0</span>
              <span className="mt-1 block text-xs text-slate-600 lg:text-base [@media(max-height:46rem)]:lg:text-xs">{tx("điểm phù hợp / 100")}</span>
            </p>
          </div>
          <p className="absolute -bottom-8 left-1/2 -translate-x-1/2 text-xs text-slate-500">{tx("Ví dụ minh hoạ")}</p>
        </div>
      </div>
    </section>
  );
}
