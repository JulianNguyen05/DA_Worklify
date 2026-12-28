import React, { useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { animate, createDrawable, createTimeline, stagger } from 'animejs';
import { ArrowRight, Building2, CheckCircle2 } from 'lucide-react';
import { buttonClasses } from '@/components/common/Button';
import { tx } from '@/i18n';
import JobTrack from './JobTrack';
import { AI_FEATURES, CATEGORIES, EMPLOYER_POINTS } from './homeContent';
import { RisingWords, prefersReducedMotion, useReveal, useScrollScene } from './motion';

function Title({ children }) {
  return (
    <h2 data-rise="" className="font-display text-3xl font-bold tracking-tight sm:text-5xl sm:leading-tight">
      <RisingWords text={children} />
    </h2>
  );
}

/* ── Lĩnh vực: biểu tượng tự vẽ nét theo vị trí cuộn ── */
const strokesOf = (el) => createDrawable(el.querySelectorAll('svg > *'));

function buildIndustries(el) {
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } });
  [...el.children].forEach((cell, i) => {
    timeline.add(strokesOf(cell), { draw: ['0 0', '0 1'], duration: 500 }, i * 110);
    timeline.add(cell.querySelector('[data-label]'), { opacity: [0, 1], translateY: [16, 0], duration: 350, ease: 'out(3)' }, i * 110 + 150);
  });
  return timeline;
}

function Industries() {
  const grid = useRef(null);
  const navigate = useNavigate();
  useScrollScene(grid, buildIndustries, 0.96);
  const redraw = (e) => {
    if (e.pointerType !== 'mouse' || prefersReducedMotion()) return;
    animate(strokesOf(e.currentTarget), { draw: ['0 0', '0 1'], duration: 700, ease: 'inOut(3)', delay: stagger(60) });
  };
  return (
    <section className="page-container py-20 lg:py-32">
      <Title>{tx("Khám phá theo lĩnh vực")}</Title>
      <div ref={grid} className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/12 bg-white/12 lg:mt-14 lg:grid-cols-4">
        {CATEGORIES.map(({ icon: Icon, label, industry }) => (
          <button
            key={industry}
            type="button"
            onPointerEnter={redraw}
            onClick={() => navigate(`/jobs?industry=${encodeURIComponent(industry)}`)}
            className="group flex min-h-44 flex-col justify-between bg-slate-950 p-5 text-left transition-colors duration-200 hover:bg-slate-900 focus-visible:bg-slate-900 focus-visible:outline-none sm:min-h-56 sm:p-7"
          >
            <Icon className="h-12 w-12 text-accent-400 sm:h-16 sm:w-16" strokeWidth={1.25} />
            <span data-label="" className="text-base font-semibold leading-snug sm:text-lg">{label}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

/* ── AI: một dòng trong CV được gạch đi và viết lại ── */
const REWRITTEN = tx("Xây dựng REST API đơn hàng bằng Spring Boot và MySQL cho web bán hàng");

function buildRewrite(el) {
  const part = (name) => el.querySelectorAll(`[data-part="${name}"]`);
  return createTimeline({ autoplay: false, defaults: { ease: 'out(3)' } })
    .add(part('strike'), { backgroundSize: ['0% 2px', '100% 2px'], duration: 400, ease: 'linear' }, 350)
    .add(part('before'), { opacity: [1, 0.45], duration: 250 }, 650)
    .add(part('word'), { opacity: [0, 1], translateY: [14, 0], duration: 220, delay: stagger(55) }, 800)
    .add(part('match'), { scale: [0.8, 1], opacity: [0.25, 1], duration: 260, delay: stagger(130) }, 1300);
}

function Assistant() {
  const paper = useRef(null);
  useScrollScene(paper, buildRewrite);
  return (
    <section className="page-container grid items-center gap-12 py-20 lg:grid-cols-2 lg:gap-16 lg:py-32">
      <div>
        <Title>{tx("Biết trước hồ sơ khớp bao nhiêu — và cách cải thiện")}</Title>
        <dl data-reveal="" className="mt-8 space-y-5">
          {AI_FEATURES.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="flex gap-4">
              <Icon className="mt-0.5 h-6 w-6 shrink-0 text-accent-400" strokeWidth={1.5} aria-hidden="true" />
              <div>
                <dt className="text-lg font-semibold">{title}</dt>
                <dd className="mt-1 max-w-md leading-relaxed text-slate-300">{desc}</dd>
              </div>
            </div>
          ))}
        </dl>
      </div>
      <figure>
        <div ref={paper} className="rounded-2xl bg-white p-6 text-slate-900 sm:p-9">
          <p className="text-sm font-semibold text-brand-700">{tx("Kinh nghiệm")}</p>
          <p className="mt-1 font-display text-xl font-bold">Java Backend Developer</p>
          <p data-part="before" className="mt-6 text-lg leading-relaxed" style={{ opacity: 0.45 }}>
            <span data-part="strike" className="bg-[linear-gradient(currentColor,currentColor)] bg-[position:0_55%] bg-no-repeat" style={{ backgroundSize: '100% 2px' }}>
              {tx("Làm backend cho web bán hàng")}
            </span>
          </p>
          <p className="mt-3 text-xl font-semibold leading-relaxed sm:text-2xl sm:leading-relaxed">
            {REWRITTEN.split(' ').map((word, i) => (
              <React.Fragment key={i}>{i > 0 && ' '}<span data-part="word" className="inline-block">{word}</span></React.Fragment>
            ))}
          </p>
          <p className="mt-7 border-t border-slate-200 pt-5 text-sm text-slate-600">{tx("Khớp thêm với yêu cầu của tin")}</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {['Spring Boot', 'MySQL', 'REST API'].map((skill) => (
              <li key={skill} data-part="match" className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1.5 text-sm font-semibold text-brand-700">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> {skill}
              </li>
            ))}
          </ul>
        </div>
        <figcaption className="mt-3 text-center text-xs text-slate-300">{tx("Ví dụ minh hoạ")}</figcaption>
      </figure>
    </section>
  );
}

/* ── Nhà tuyển dụng: hồ sơ tới theo thứ tự nộp, chấm xong thì tự xếp lại theo điểm ── */
const RANKED = [
  { name: tx("Ứng viên A"), score: 86, arrived: 2 },
  { name: tx("Ứng viên B"), score: 72, arrived: 0 },
  { name: tx("Ứng viên D"), score: 61, arrived: 3 },
  { name: tx("Ứng viên C"), score: 48, arrived: 1 },
];

function buildRanking(el) {
  const rows = [...el.children];
  const step = rows[1].offsetTop - rows[0].offsetTop;
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'inOut(3)' } });
  rows.forEach((row, i) => {
    const { score, arrived } = RANKED[i];
    const start = 200 + arrived * 90;
    timeline
      .add(row.querySelector('[data-bar]'), { scaleX: [0, score / 100], duration: 600, ease: 'out(3)' }, start)
      .add(row.querySelector('[data-score]'), { innerHTML: [0, score], modifier: Math.round, duration: 600, ease: 'out(3)' }, start)
      .add(row, { translateY: [(arrived - i) * step, 0], duration: 500 }, 1050);
  });
  return timeline;
}

function Employers() {
  const list = useRef(null);
  useScrollScene(list, buildRanking);
  return (
    <section className="page-container grid items-center gap-12 pb-28 pt-20 lg:grid-cols-2 lg:gap-16 lg:py-32">
      <div className="lg:order-2">
        <Title>{tx("Tìm đúng người, nhanh hơn")}</Title>
        <p className="mt-4 max-w-md text-base leading-relaxed text-slate-300 sm:text-lg">
          {tx("Đăng tin, nhận hồ sơ và để AI giúp bạn ưu tiên những ứng viên phù hợp nhất.")}
        </p>
        <ul data-reveal="" className="mt-6 space-y-3">
          {EMPLOYER_POINTS.map((point) => (
            <li key={point} className="flex items-start gap-3"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent-400" aria-hidden="true" /> {point}</li>
          ))}
        </ul>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/auth/register?role=employer" className={buttonClasses({ size: 'lg' })}>
            {tx("Đăng tin tuyển dụng")} <ArrowRight className="h-4 w-4" />
          </Link>
          <Link to="/companies" className={buttonClasses({ variant: 'outline', size: 'lg', className: 'border-white/20 bg-transparent text-white hover:bg-white/10 hover:text-white' })}>
            <Building2 className="h-4 w-4" /> {tx("Xem các công ty")}
          </Link>
        </div>
      </div>
      <figure>
        <ol ref={list} className="space-y-3">
          {RANKED.map(({ name, score }, i) => (
            <li key={name} className="relative rounded-2xl border border-white/12 bg-slate-900 px-5 py-4" style={{ zIndex: RANKED.length - i }}>
              <div className="flex items-baseline justify-between">
                <span className="text-lg font-semibold">{name}</span>
                <span data-score="" className="font-display text-3xl font-bold tabular-nums">{score}</span>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div data-bar="" className="h-full origin-left bg-linear-to-r from-brand-500 to-accent-400" style={{ transform: `scaleX(${score / 100})` }} />
              </div>
            </li>
          ))}
        </ol>
        <figcaption className="mt-3 text-center text-xs text-slate-300">{tx("Ví dụ minh hoạ")}</figcaption>
      </figure>
    </section>
  );
}

/** Phần còn lại của trang chủ cho khách, nối liền nền với GuestIntro: mỗi mục là một cảnh chạy theo vị trí cuộn. */
export default function GuestScenes({ jobs, total, loading }) {
  const root = useRef(null);
  useReveal(root);
  return (
    <div ref={root} className="theme-light isolate bg-slate-950 bg-[radial-gradient(ellipse_50%_16%_at_20%_36%,color-mix(in_oklab,var(--color-brand-600)_26%,transparent),transparent),radial-gradient(ellipse_50%_18%_at_85%_66%,color-mix(in_oklab,var(--color-accent-500)_18%,transparent),transparent),radial-gradient(ellipse_50%_14%_at_15%_90%,color-mix(in_oklab,var(--color-brand-600)_26%,transparent),transparent)] text-white">
      {(loading || jobs.length > 0) && <JobTrack jobs={jobs} total={total} loading={loading} />}
      <Industries />
      <Assistant />
      <Employers />
    </div>
  );
}
