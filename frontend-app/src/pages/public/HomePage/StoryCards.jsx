import React from 'react';
import { Check, Plus } from 'lucide-react';
import { cn } from '@/utils/cn';
import { tx } from '@/i18n';
import { KNOWN, POINTS_PER_SKILL, RIGHT_ROW, SKILLS } from './threadStory';

// Các tấm thẻ trong câu chuyện ở đầu trang chủ. Hai thẻ có số hàng và đầu thẻ cao bằng nhau để sợi nối đúng hàng.
const REQUIREMENTS = SKILLS.map((_, row) => SKILLS[RIGHT_ROW.indexOf(row)]);
/** Một người dùng cho cả thẻ hồ sơ và ba tờ CV: các tờ đều lấy từ cùng một hồ sơ. */
const NAME = 'Julian Nguyen';
const CARD = 'relative flex h-full w-[42%] flex-col rounded-xl border border-slate-200 bg-surface shadow-raised sm:w-[36%] sm:rounded-2xl lg:w-[23rem]';
const HEAD = 'flex h-12 shrink-0 items-center gap-3 border-b border-slate-200 px-3 sm:h-[4.5rem] sm:px-5 [@media(max-height:46rem)]:sm:h-14';
const ROW = 'relative flex min-h-0 items-center gap-2 px-3 font-display text-sm font-semibold sm:px-5 sm:text-lg lg:text-xl';

/** Đầu nối của sợi, nằm ngay trên mép thẻ. */
const Port = ({ side, className }) => (
  <span aria-hidden="true" className={cn('absolute top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full border-2 bg-surface transition-colors duration-300', side === 'right' ? '-right-[5px]' : '-left-[5px]', className)} />
);

export function ProfileCard() {
  return (
    <div data-profile="" className={CARD}>
      <div className={HEAD}>
        <span aria-hidden="true" className="hidden h-10 w-10 shrink-0 place-items-center rounded-full bg-orange-100 font-display font-semibold text-orange-700 sm:grid">{NAME[0]}</span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold sm:text-base">{tx("Hồ sơ của bạn")}</p>
          <p className="hidden truncate text-sm text-slate-500 sm:block">Java Developer</p>
        </div>
      </div>
      <ul data-rows="" className="grid min-h-0 flex-1 auto-rows-fr">
        {SKILLS.map((skill, i) => (
          <li key={skill} data-row="" className={cn(ROW, 'group/row')} data-on="false">
            {i >= KNOWN && (
              <span data-slot="" className="absolute inset-x-2 inset-y-1.5 flex items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-2 font-sans text-xs font-medium text-slate-500 sm:inset-x-3 sm:text-sm">
                <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> <span className="truncate">{tx("Thêm kỹ năng")}</span>
              </span>
            )}
            <span data-own="" className="truncate">{skill}</span>
            {i >= KNOWN && (
              <span data-own="" className="ml-auto hidden font-sans text-sm font-semibold text-emerald-700 sm:inline">{tx("+{{n}} điểm", { n: POINTS_PER_SKILL })}</span>
            )}
            <Port side="right" className="border-slate-300 group-data-[on=true]/row:border-[var(--thread-warm)]" />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function JobCard() {
  return (
    <div data-job="" data-applied="false" className={cn(CARD, 'group/job')} style={{ visibility: 'hidden' }}>
      <div className={cn(HEAD, 'justify-between')}>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold sm:text-base">Backend Developer</p>
          <p className="hidden truncate text-sm text-slate-500 sm:block">{tx("Tin tuyển dụng yêu cầu")}</p>
        </div>
        <span className="hidden shrink-0 items-center gap-1 rounded-md bg-emerald-50 px-2 py-1 text-sm font-semibold text-emerald-700 opacity-0 transition-opacity duration-500 group-data-[applied=true]/job:opacity-100 lg:inline-flex">
          <Check className="h-4 w-4" aria-hidden="true" /> {tx("Đã ứng tuyển")}
        </span>
      </div>
      <ul className="grid min-h-0 flex-1 auto-rows-fr">
        {REQUIREMENTS.map((skill) => (
          <li key={skill} data-need="" data-state="idle" className={cn(ROW, 'group/row text-slate-500 transition-colors duration-300 data-[state=met]:text-slate-900')}>
            <Port side="left" className="border-slate-300 group-data-[state=met]/row:border-[var(--thread-cool)] group-data-[state=missing]/row:border-amber-500" />
            <span className="truncate">{skill}</span>
            <span className="relative ml-auto grid shrink-0 items-center justify-items-end">
              <Check className="col-start-1 row-start-1 h-4 w-4 text-[var(--thread-cool)] opacity-0 transition-opacity duration-300 group-data-[state=met]/row:opacity-100 sm:h-5 sm:w-5" aria-hidden="true" />
              <span className="col-start-1 row-start-1 hidden rounded-md bg-amber-50 px-2 py-0.5 font-sans text-sm font-medium text-amber-700 opacity-0 transition-opacity duration-300 group-data-[state=missing]/row:opacity-100 sm:block">{tx("Còn thiếu")}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const Lines = ({ widths, className = 'bg-slate-200' }) => widths.map((w, i) => (
  <span key={i} className={cn('block h-[0.35em] rounded-full', className)} style={{ width: `${w}%` }} />
));
const Known = ({ className }) => SKILLS.slice(0, KNOWN).map((skill) => <span key={skill} className={cn('block truncate text-[0.72em] font-semibold leading-tight', className)}>{skill}</span>);

const SHEET = 'relative aspect-[1/1.414] shrink-0 overflow-hidden rounded-md bg-white shadow-raised ring-1 ring-slate-200';

/** Ba tờ CV từ cùng một hồ sơ (vẽ bằng HTML, không kéo mã của trình tạo CV vào trang chủ). */
export function CvSheets() {
  return (
    <div data-sheets="" aria-hidden="true" className="theme-light absolute inset-y-0 right-0 flex w-[50%] items-center justify-end text-[clamp(0.5rem,1.9svh,1rem)] sm:w-[56%] lg:w-[calc(100%-26rem)] lg:justify-center" style={{ visibility: 'hidden' }}>
      <div data-sheet="" className={cn(SHEET, 'hidden h-[84%] lg:block')}>
        <div className="space-y-[0.5em] p-[1.2em]">
          <span className="block text-center font-serif text-[1.15em] font-semibold text-slate-900">{NAME}</span>
          <span className="mx-auto block h-px w-full bg-slate-800" />
          <Lines widths={[100, 92, 70]} />
          <span className="block h-px w-full bg-slate-300" />
          <Known className="text-slate-800" />
          <span className="block h-px w-full bg-slate-300" />
          <Lines widths={[96, 88, 100, 62]} />
        </div>
      </div>
      <div data-sheet="" className={cn(SHEET, 'hidden sm:block sm:h-[82%] lg:-ml-4 lg:h-full')}>
        <div className="space-y-[0.35em] bg-brand-600 p-[1.2em]">
          <span className="block font-display text-[1.25em] font-semibold text-white">{NAME}</span>
          <span className="block text-[0.75em] text-white">Java Developer</span>
        </div>
        <div className="space-y-[0.6em] p-[1.2em]">
          <Lines widths={[34]} className="bg-brand-600" />
          <Lines widths={[100, 94, 78]} />
          <Lines widths={[28]} className="bg-brand-600" />
          <Known className="text-slate-800" />
          <Lines widths={[40]} className="bg-brand-600" />
          <Lines widths={[98, 86, 100, 58]} />
        </div>
      </div>
      <div data-sheet="" className={cn(SHEET, 'flex w-[84%] sm:-ml-[28%] sm:h-[70%] sm:w-auto lg:-ml-4 lg:h-[84%]')}>
        <div className="w-1/2 space-y-[0.55em] bg-slate-900 p-[0.5em] sm:w-[42%] sm:p-[0.7em]">
          <span className="block aspect-square w-[62%] rounded-full bg-slate-600" />
          <Lines widths={[80, 60]} className="bg-slate-500" />
          <Known className="text-[0.62em] text-white" />
        </div>
        <div className="min-w-0 flex-1 space-y-[0.6em] p-[0.5em] sm:p-[1em]">
          <span className="block font-display text-[0.8em] font-semibold leading-tight text-slate-900 sm:text-[1em]">{NAME}</span>
          <Lines widths={[50]} className="bg-accent-500" />
          <Lines widths={[100, 90, 74]} />
          <Lines widths={[42]} className="bg-accent-500" />
          <Lines widths={[96, 100, 82, 60]} />
        </div>
      </div>
    </div>
  );
}
