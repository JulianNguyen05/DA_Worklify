import React, { useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MapPin } from 'lucide-react';
import { animate } from 'animejs';
import Avatar from '@/components/common/Avatar';
import { getFileUrl } from '@/utils/fileUrl';
import { tx } from '@/i18n';
import { RisingWords } from './motion';

const NAV_HEIGHT = 64;
// Màn hình đủ lớn: khung đứng yên, cuộn dọc đẩy dải thẻ sang ngang. Còn lại thì vuốt ngang như bình thường.
const PINNED = '(min-width: 64rem) and (min-height: 36rem) and (prefers-reduced-motion: no-preference)';
const cardClass = 'flex h-72 w-[17.5rem] shrink-0 snap-start flex-col rounded-3xl border border-slate-200 p-6 transition-colors duration-200 hover:border-brand-500 focus-visible:border-brand-500 focus-visible:outline-none sm:h-80 sm:w-[21rem]';

/** Việc làm mới nhất (khách): dải thẻ trượt ngang theo vị trí cuộn. */
export default function JobTrack({ jobs, total, loading }) {
  const section = useRef(null);
  const viewport = useRef(null);
  const track = useRef(null);
  const bar = useRef(null);
  const distance = useRef(0);

  useLayoutEffect(() => {
    const media = window.matchMedia(PINNED);
    const view = { x: 0 };
    let target = 0;
    let follow = null;
    let frame = 0;

    const paint = () => {
      track.current.style.transform = distance.current ? `translate3d(${-view.x}px, 0, 0)` : '';
      bar.current.style.transform = `scaleX(${distance.current ? view.x / distance.current : 0})`;
    };
    const read = () => {
      frame = 0;
      const x = Math.min(distance.current, Math.max(0, NAV_HEIGHT - section.current.getBoundingClientRect().top));
      if (x === target) return;
      target = x;
      follow?.cancel();
      follow = animate(view, { x, duration: 450, ease: 'out(3)', onUpdate: paint });
    };
    const layout = () => {
      distance.current = media.matches ? Math.max(0, track.current.scrollWidth - viewport.current.clientWidth) : 0;
      section.current.style.height = distance.current ? `calc(100svh - ${NAV_HEIGHT}px + ${distance.current}px)` : '';
      if (distance.current) viewport.current.scrollLeft = 0;
      follow?.cancel();
      view.x = Math.min(view.x, distance.current);
      target = -1;
      paint();
      read();
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(read); };
    layout();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', layout);
    return () => {
      cancelAnimationFrame(frame);
      follow?.cancel();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', layout);
    };
  }, [jobs, loading]);

  // Đi bằng phím Tab: cuộn trang tới chỗ thẻ đang chọn nằm trong khung
  const onFocus = (e) => {
    if (!distance.current || !e.target.matches(':focus-visible')) return;
    viewport.current.scrollLeft = 0;
    const top = section.current.getBoundingClientRect().top + window.scrollY - NAV_HEIGHT;
    window.scrollTo({ top: top + Math.min(distance.current, Math.max(0, e.target.offsetLeft - 48)), behavior: 'instant' });
  };

  return (
    <section ref={section} className="relative">
      <div className="py-20 lg:sticky lg:top-16 lg:flex lg:min-h-[calc(100svh-4rem)] lg:flex-col lg:justify-center lg:py-10">
        <div className="page-container w-full">
          <h2 data-rise="" className="font-display text-3xl font-semibold tracking-tight sm:text-5xl sm:leading-tight">
            <RisingWords text={tx("Việc làm mới nhất")} />
          </h2>
          <div
            ref={viewport}
            className="-mx-4 mt-8 snap-x snap-mandatory scroll-px-4 overflow-x-auto px-4 pb-3 [scrollbar-width:none] sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:mx-0 lg:mt-12 lg:snap-none lg:scroll-px-0 lg:px-0 lg:motion-safe:overflow-visible"
          >
            <div ref={track} onFocus={onFocus} className="relative flex w-max gap-4 will-change-transform sm:gap-6">
              {loading && [0, 1, 2, 3].map((i) => <div key={i} className={`${cardClass} animate-pulse bg-surface`} />)}
              {jobs.map((job) => (
                <Link key={job.id} to={`/jobs/${job.id}`} className={`${cardClass} bg-surface`}>
                  <span className="flex items-center gap-3 text-sm text-slate-600">
                    <Avatar src={job.logoUrl ? getFileUrl(job.logoUrl) : null} name={job.companyName || job.title} square />
                    <span className="line-clamp-2">{job.companyName}</span>
                  </span>
                  <h3 className="mt-6 line-clamp-3 font-display text-2xl font-semibold leading-snug tracking-tight">{job.title}</h3>
                  <span className="mt-auto text-lg font-semibold text-brand-600">{job.salaryRange || tx("Thỏa thuận")}</span>
                  {job.location && (
                    <span className="mt-1 inline-flex items-center gap-1.5 text-sm text-slate-600"><MapPin className="h-3.5 w-3.5" /> {job.location}</span>
                  )}
                </Link>
              ))}
              {!loading && (
                <Link to="/jobs" className={`${cardClass} justify-between border-brand-600! bg-brand-600 text-white`}>
                  <span className="font-display text-6xl font-bold tabular-nums">{total ?? ''}</span>
                  <span className="flex items-center justify-between text-lg font-semibold">{tx("Xem tất cả việc làm")} <ArrowRight className="h-5 w-5" /></span>
                </Link>
              )}
            </div>
          </div>
          <div className="mt-8 hidden h-0.5 bg-slate-200 lg:motion-safe:block" aria-hidden="true">
            <div ref={bar} className="h-full origin-left bg-brand-600" style={{ transform: 'scaleX(0)' }} />
          </div>
        </div>
      </div>
    </section>
  );
}
