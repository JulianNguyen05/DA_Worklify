import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle, ArrowRight, Briefcase, Check, Flag, Gauge, GraduationCap, Info, Plus, RotateCcw, Search, Target, TrendingUp, X,
} from 'lucide-react';
import matchingService, { getMatchingErrorMessage } from '@/features/matching/matchingService';
import {
  HIGH_SCORE, goalPath, missingRequirements, nearJobs, projectedScore, searchJobs, suggestSkills, summarize,
} from '@/features/matching/skillMap';
import PageHeader from '@/components/common/PageHeader';
import StatCard from '@/components/common/StatCard';
import Card, { CardBody, CardHeader } from '@/components/common/Card';
import Badge from '@/components/common/Badge';
import Button, { buttonClasses } from '@/components/common/Button';
import Input from '@/components/common/Input';
import Pagination from '@/components/common/Pagination';
import Tabs from '@/components/common/Tabs';
import EmptyState from '@/components/common/EmptyState';
import { PageLoader } from '@/components/common/Spinner';
import { MatchScoreBadge, getMatchLevel } from '@/components/shared/MatchScore';
import { workTypeLabel } from '@/components/shared/jobLabels';
import { cn } from '@/utils/cn';
import { tx } from '@/i18n';

const SKILLS_SHOWN = 6;
const MORE_SKILLS_SHOWN = 18;
const JOBS_PER_PAGE = 6;

const round = (n) => Math.round(n);
const orText = (skills) => skills.join(` ${tx("hoặc")} `);

/** Điểm hiện tại, kèm điểm dự kiến khi đang thử thêm kỹ năng. */
function ScoreChange({ from, to }) {
  if (round(from) === round(to)) return <MatchScoreBadge score={to} />;
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="text-xs text-slate-500 tabular-nums">{round(from)}</span>
      <ArrowRight className="h-3 w-3 text-slate-400" aria-label={tx("thành")} />
      <MatchScoreBadge score={to} />
    </span>
  );
}

/** Thanh điểm: phần hiện tại đậm, phần tăng thêm nhạt hơn, vạch ở mốc phù hợp cao. */
function ScoreBar({ from, to }) {
  const level = getMatchLevel(to);
  return (
    <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
      <div className={cn('absolute inset-y-0 left-0 bar-in rounded-full opacity-40 transition-[width] duration-300', level.bar)} style={{ width: `${to}%` }} />
      <div className={cn('absolute inset-y-0 left-0 bar-in rounded-full transition-[width] duration-300', level.bar)} style={{ width: `${Math.min(from, to)}%` }} />
      <div className="absolute inset-y-0 w-px bg-slate-400" style={{ left: `${HIGH_SCORE}%` }} />
    </div>
  );
}

function SkillToggle({ skill, active, onToggle, jobCount }) {
  return (
    <button
      type="button"
      onClick={() => onToggle(skill)}
      aria-pressed={active}
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors',
        active
          ? 'border-brand-600 bg-brand-600 text-white hover:bg-brand-700'
          : 'border-slate-300 bg-surface text-slate-700 hover:border-brand-400 hover:text-brand-700',
      )}
    >
      {active ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
      {skill}
      {jobCount > 1 && <span className="font-normal text-slate-500">· {tx("{{n}} tin", { n: jobCount })}</span>}
    </button>
  );
}

function benefitText(s) {
  const parts = [];
  if (s.newHigh > 0) parts.push(tx("thêm {{n}} việc đạt mức phù hợp cao", { n: s.newHigh }));
  else if (s.newMedium > 0) parts.push(tx("thêm {{n}} việc đạt mức phù hợp trung bình", { n: s.newMedium }));
  parts.push(tx("{{n}} tin gần hồ sơ của bạn đang cần, mỗi tin tăng khoảng {{p}} điểm", { n: s.jobCount, p: round(s.averageGain) }));
  return parts;
}

export default function SkillMapPage() {
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const jobsRef = useRef(null);

  // Kỹ năng đang thử, công việc mục tiêu, tab và trang đang xem nằm trên URL: mở một tin rồi quay lại vẫn còn
  const tryKey = params.getAll('try').join('\n');
  const learned = useMemo(() => new Set(tryKey ? tryKey.split('\n') : []), [tryKey]);
  const goalId = Number(params.get('goal')) || null;

  const update = (change) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    change(next);
    return next;
  }, { replace: true, preventScrollReset: true });

  const setLearned = (skills) => update((next) => {
    next.delete('try');
    [...skills].forEach((s) => next.append('try', s));
  });
  const toggle = (skill) => {
    const next = new Set(learned);
    if (!next.delete(skill)) next.add(skill);
    setLearned(next);
  };
  const setGoal = (id) => update((next) => (id ? next.set('goal', String(id)) : next.delete('goal')));

  const query = params.get('q') || '';
  const setView = (value) => update((next) => { next.delete('page'); next.delete('q'); if (value === 'all') next.set('view', 'all'); else next.delete('view'); });
  const setQuery = (value) => update((next) => { next.delete('page'); if (value) next.set('q', value); else next.delete('q'); });
  const setPage = (n) => {
    update((next) => (n > 1 ? next.set('page', String(n)) : next.delete('page')));
    jobsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const load = useCallback(async () => {
    setError(null);
    setData(null);
    try {
      const res = await matchingService.getMySkillMap();
      setData(res.data);
    } catch (err) {
      setError({ message: getMatchingErrorMessage(err), needsProfile: err?.response?.status === 400 });
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const jobs = useMemo(() => data?.jobs || [], [data]);
  const now = useMemo(() => summarize(jobs, new Set()), [jobs]);
  const projected = useMemo(() => summarize(jobs, learned), [jobs, learned]);
  const suggestions = useMemo(() => suggestSkills(jobs, learned), [jobs, learned]);
  const ranked = useMemo(
    () => jobs
      .map((job) => ({ job, from: job.match.score, to: projectedScore(job, learned), missing: missingRequirements(job, new Set()) }))
      .sort((a, b) => b.to - a.to || b.from - a.from),
    [jobs, learned],
  );
  const goal = jobs.find((j) => j.id === goalId);
  const path = useMemo(() => (goal ? goalPath(goal, jobs) : null), [goal, jobs]);

  if (!data && !error) return <PageLoader label={tx("AI đang so hồ sơ của bạn với các tin đang mở...")} />;

  const header = (
    <PageHeader
      overlap
      title={tx("Bản đồ kỹ năng")}
      description={tx("Nên học kỹ năng nào tiếp theo để hợp với nhiều việc đang tuyển hơn.")}
    />
  );

  if (error || jobs.length === 0) {
    return (
      <div className="page-container space-y-6 py-8">
        {header}
        <Card>
          {error ? (
            <EmptyState
              tone={error.needsProfile ? 'neutral' : 'danger'}
              icon={AlertCircle}
              title={error.needsProfile ? tx("Hồ sơ chưa đủ thông tin") : tx("Chưa lập được bản đồ kỹ năng")}
              description={error.message}
              action={error.needsProfile
                ? <Link to="/candidate/profile" className={buttonClasses()}>{tx("Cập nhật hồ sơ")}</Link>
                : <Button onClick={load}>{tx("Thử lại")}</Button>}
            />
          ) : (
            <EmptyState icon={Briefcase} title={tx("Chưa có tin nào đang mở")} description={tx("Khi có tin tuyển dụng mới, bản đồ kỹ năng sẽ hiện ở đây.")} />
          )}
        </Card>
      </div>
    );
  }

  const change = (to, from) => (to > from ? tx("tăng {{n}} so với hiện tại", { n: Math.round((to - from) * 10) / 10 }) : null);
  const moreSkills = suggestions.slice(SKILLS_SHOWN, SKILLS_SHOWN + MORE_SKILLS_SHOWN);

  // Mặc định chỉ hiện tin gần hồ sơ; tab "Tất cả" dành cho người muốn chuyển nghề
  const showAll = params.get('view') === 'all' || now.nearCount === 0;
  const inView = new Set((showAll ? searchJobs(jobs, query) : nearJobs(jobs)).map((j) => j.id));
  const listed = ranked.filter(({ job }) => inView.has(job.id));
  const totalPages = Math.max(1, Math.ceil(listed.length / JOBS_PER_PAGE));
  const page = Math.min(Math.max(1, Number.parseInt(params.get('page'), 10) || 1), totalPages);
  const visibleJobs = listed.slice((page - 1) * JOBS_PER_PAGE, page * JOBS_PER_PAGE);

  return (
    <div className="page-container space-y-6 py-8">
      {header}

      <section className="grid gap-3 sm:grid-cols-3 sm:gap-4" aria-live="polite">
        <StatCard
          label={tx("Việc phù hợp cao (từ 75 điểm)")} value={`${projected.high}/${jobs.length}`} icon={Target} tone="emerald"
          hint={change(projected.high, now.high) || tx("tin đang mở trên Worklify")}
        />
        <StatCard
          label={tx("Việc phù hợp trung bình (50–74)")} value={`${projected.medium}/${jobs.length}`} icon={Gauge} tone="amber"
          hint={projected.medium !== now.medium ? tx("hiện tại {{n}}", { n: now.medium })
            : now.medium > 0 ? tx("cần thêm vài kỹ năng để lên mức cao") : tx("tin đang mở trên Worklify")}
        />
        <StatCard
          label={tx("Điểm trung bình các tin gần hồ sơ")} value={now.nearCount ? round(projected.nearAverage) : '–'} icon={TrendingUp} tone="brand"
          hint={now.nearCount === 0 ? tx("chưa có tin nào gần hồ sơ") : change(projected.nearAverage, now.nearAverage) || tx("tính trên {{n}} tin", { n: now.nearCount })}
        />
      </section>

      {goalId && !goal && (
        <Card><CardBody className="flex items-center gap-2 text-sm text-slate-600">
          <Info className="h-4 w-4 shrink-0" /> {tx("Công việc mục tiêu không còn nhận hồ sơ, hãy chọn một việc khác ở danh sách bên dưới.")}
        </CardBody></Card>
      )}
      {goal && (
        <Card>
          <CardHeader
            icon={Flag}
            title={tx("Mục tiêu: {{title}}", { title: goal.title })}
            description={[goal.companyName, goal.location].filter(Boolean).join(' · ')}
            action={<Button variant="ghost" size="sm" onClick={() => setGoal(null)}><X className="h-4 w-4" /> {tx("Bỏ mục tiêu")}</Button>}
          />
          <CardBody>
            {path.steps.length === 0 ? (
              <p className="text-sm text-slate-600">
                {tx("Hồ sơ của bạn đã có đủ kỹ năng tin này nêu ({{n}} điểm). Phần điểm còn lại đến từ kinh nghiệm và nội dung hồ sơ.", { n: round(path.startScore) })}
              </p>
            ) : (
              <>
                <ol className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-stretch">
                  <li className="rounded-lg border border-slate-200 px-3 py-2">
                    <p className="text-xs text-slate-500">{tx("Hồ sơ hiện tại")}</p>
                    <p className="mt-1"><MatchScoreBadge score={path.startScore} /></p>
                  </li>
                  {path.steps.map((step, i) => (
                    <li key={step.skill} className="rounded-lg border border-slate-200 px-3 py-2">
                      <p className="text-xs text-slate-500">
                        {tx("Bước {{n}}", { n: i + 1 })}{step.otherJobs > 0 && ` · ${tx("{{n}} tin khác cũng cần", { n: step.otherJobs })}`}
                      </p>
                      <p className="mt-1 flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
                        {step.skill} <MatchScoreBadge score={step.scoreAfter} />
                      </p>
                      {step.alternatives.length > 0 && (
                        <p className="mt-1 text-xs text-slate-500">{tx("hoặc {{skills}}", { skills: orText(step.alternatives) })}</p>
                      )}
                    </li>
                  ))}
                </ol>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <Button size="sm" onClick={() => setLearned(new Set([...learned, ...path.steps.map((s) => s.skill)]))}>
                    {tx("Thử cả lộ trình")}
                  </Button>
                  <p className="text-sm text-slate-600">
                    {path.finalScore >= HIGH_SCORE
                      ? tx("Học đủ các kỹ năng này, hồ sơ đạt mức phù hợp cao.")
                      : tx("Học đủ kỹ năng vẫn chưa tới 75 điểm: cần thêm kinh nghiệm hoặc viết hồ sơ sát công việc này hơn.")}
                  </p>
                </div>
              </>
            )}
          </CardBody>
        </Card>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <Card>
          <CardHeader icon={GraduationCap} title={tx("Nên học gì tiếp")} description={tx("Bấm để thử, điểm của mọi tin đổi ngay. Hồ sơ của bạn không bị sửa.")} />
          {learned.size > 0 && (
            <div className="border-b border-slate-100 px-5 py-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-slate-700">{tx("Đang thử {{n}} kỹ năng", { n: learned.size })}</p>
                <Button variant="ghost" size="xs" onClick={() => setLearned([])}><RotateCcw className="h-3.5 w-3.5" /> {tx("Bỏ hết")}</Button>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[...learned].map((s) => <SkillToggle key={s} skill={s} active onToggle={toggle} />)}
              </div>
              <p className="mt-3 text-xs text-slate-500">
                {tx("Đã biết kỹ năng này rồi?")}{' '}
                <Link to="/candidate/profile" className="font-medium text-brand-600 hover:underline">{tx("Thêm vào hồ sơ")}</Link>
              </p>
            </div>
          )}
          {now.nearCount === 0 ? (
            <EmptyState
              icon={Briefcase}
              title={tx("Chưa có tin nào gần với nghề của bạn")}
              description={tx("Các tin đang mở đều khác khá xa hồ sơ nên chưa gợi ý được kỹ năng. Nếu muốn chuyển nghề, hãy chọn một tin và bấm Đặt làm mục tiêu. Nếu hồ sơ còn sơ sài, bổ sung kỹ năng và kinh nghiệm để so chính xác hơn.")}
              action={(
                <div className="flex flex-wrap justify-center gap-2">
                  <Link to="/jobs" className={buttonClasses({ variant: 'outline', size: 'sm' })}>{tx("Tìm việc làm")}</Link>
                  <Link to="/candidate/profile" className={buttonClasses({ variant: 'outline', size: 'sm' })}>{tx("Cập nhật hồ sơ")}</Link>
                </div>
              )}
            />
          ) : suggestions.length === 0 ? (
            <EmptyState icon={Check} title={tx("Không còn kỹ năng nào thiếu")} description={tx("Các tin gần hồ sơ của bạn không yêu cầu thêm kỹ năng nào khác.")} />
          ) : (
            <ul className="divide-y divide-slate-100">
              {suggestions.slice(0, SKILLS_SHOWN).map((s) => {
                const [main, ...rest] = benefitText(s);
                return (
                  <li key={s.skill} className="flex items-center gap-4 px-5 py-3.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-900">{s.skill}</p>
                      <p className={cn('mt-0.5 text-sm first-letter:uppercase', rest.length ? 'font-medium text-emerald-700' : 'text-slate-500')}>{main}</p>
                      {rest.map((t) => <p key={t} className="text-sm text-slate-500 first-letter:uppercase">{t}</p>)}
                    </div>
                    <Button variant="outline" size="sm" onClick={() => toggle(s.skill)} aria-label={tx("Thử thêm {{skill}}", { skill: s.skill })}>
                      <Plus className="h-4 w-4" /> {tx("Thử")}
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
          {moreSkills.length > 0 && (
            <div className="border-t border-slate-100 px-5 py-4">
              <p className="text-sm font-medium text-slate-700">{tx("Kỹ năng khác cũng đang cần")}</p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {moreSkills.map((s) => <SkillToggle key={s.skill} skill={s.skill} jobCount={s.jobCount} onToggle={toggle} active={false} />)}
              </div>
            </div>
          )}
        </Card>

        <div ref={jobsRef} className="min-w-0 scroll-mt-20">
        <Card>
          <CardHeader icon={Briefcase} title={tx("Việc đang tuyển")} description={tx("Xếp theo điểm phù hợp. Vạch trên thanh điểm là mốc 75.")} />
          <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-3 sm:flex-row sm:items-center">
            {now.nearCount > 0 && (
              <Tabs
                variant="pills"
                className="shrink-0 self-start"
                value={showAll ? 'all' : 'near'}
                onChange={setView}
                items={[
                  { value: 'near', label: tx("Gần hồ sơ"), count: now.nearCount },
                  { value: 'all', label: tx("Tất cả"), count: jobs.length },
                ]}
              />
            )}
            {showAll && (
              <Input
                type="search" icon={Search} value={query} onChange={(e) => setQuery(e.target.value)}
                placeholder={tx("Tên việc, công ty, kỹ năng...")} aria-label={tx("Tìm trong danh sách việc")}
              />
            )}
          </div>
          {listed.length === 0 && (
            <EmptyState icon={Search} title={tx("Không có việc nào khớp")} description={tx("Thử từ khoá khác hoặc xoá ô tìm kiếm.")} />
          )}
          <ul className="divide-y divide-slate-100">
            {visibleJobs.map(({ job, from, to, missing }) => (
              <li key={job.id} className="px-5 py-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link to={`/jobs/${job.id}`} className="text-sm font-semibold text-slate-900 hover:text-brand-700">{job.title}</Link>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {[job.companyName, job.location, workTypeLabel(job.workType), job.salaryRange].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <div className="shrink-0"><ScoreChange from={from} to={to} /></div>
                </div>
                <div className="mt-2.5"><ScoreBar from={from} to={to} /></div>
                <div className="mt-2.5 flex items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                  {missing.length > 0 ? (
                    <>
                      <span className="text-xs text-slate-500">{tx("Còn thiếu:")}</span>
                      {missing.map((r) => (
                        <span key={r.skills.join('|')} className="inline-flex flex-wrap items-center gap-1">
                          {r.skills.map((s, i) => (
                            <React.Fragment key={s}>
                              {i > 0 && <span className="text-xs text-slate-500">{tx("hoặc")}</span>}
                              <SkillToggle skill={s} active={learned.has(s)} onToggle={toggle} />
                            </React.Fragment>
                          ))}
                        </span>
                      ))}
                    </>
                  ) : (
                    <span className="text-xs text-slate-500">
                      {job.match.requirements.length ? tx("Bạn có đủ kỹ năng tin này nêu") : tx("Tin không nêu kỹ năng cụ thể")}
                    </span>
                  )}
                  </div>
                  {job.id === goalId ? (
                    <Badge variant="primary" icon={Flag} className="shrink-0">{tx("Mục tiêu")}</Badge>
                  ) : (
                    <Button variant="ghost" size="xs" className="shrink-0" aria-label={tx("Đặt làm mục tiêu")} title={tx("Đặt làm mục tiêu")} onClick={() => { setGoal(job.id); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
                      <Flag className="h-3.5 w-3.5" /> <span className="hidden sm:inline">{tx("Đặt làm mục tiêu")}</span>
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          {totalPages > 1 && (
            <div className="border-t border-slate-100 px-5 py-3">
              <Pagination className="mt-0" currentPage={page} totalPages={totalPages} onPageChange={setPage} />
            </div>
          )}
        </Card>
        </div>
      </div>

      <p className="flex items-start gap-2 text-xs leading-relaxed text-slate-500">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          {data.totalOpenJobs > jobs.length
            ? tx("Tính trên {{n}} tin mới nhất trong {{total}} tin đang mở trên Worklify, không phải cả thị trường.", { n: jobs.length, total: data.totalOpenJobs })
            : tx("Tính trên {{n}} tin đang mở trên Worklify, không phải cả thị trường.", { n: jobs.length })}{' '}
          {tx("Điểm sau khi học là ước tính: chỉ phần kỹ năng thay đổi, kinh nghiệm và nội dung hồ sơ giữ nguyên.")}
        </span>
      </p>
    </div>
  );
}
