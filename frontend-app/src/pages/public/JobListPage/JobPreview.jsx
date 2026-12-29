import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Calendar, Heart, Layers, MapPin, Sparkles, Wallet } from 'lucide-react';
import toast from 'react-hot-toast';
import Avatar from '@/components/common/Avatar';
import Button, { buttonClasses } from '@/components/common/Button';
import { MatchScoreBadge, MatchScoreCard, getMatchLevel } from '@/components/shared/MatchScore';
import { industryLabel, workTypeLabel } from '@/components/shared/jobLabels';
import jobService from '@/features/job/jobService';
import matchingService, { getMatchingErrorMessage } from '@/features/matching/matchingService';
import { getRole } from '@/features/auth/session';
import { getFileUrl } from '@/utils/fileUrl';
import { formatDate } from '@/utils/formatDate';
import { richTextHtml } from '@/utils/richText';
import { tx } from '@/i18n';

const PROSE = 'prose prose-sm prose-slate mt-2 max-w-none leading-relaxed text-slate-600';

/** Nội dung tin đang chọn, cột phải của trang tìm việc trên màn hình rộng. Trang cha đặt key = id tin. */
export default function JobPreview({ job, score, saved, onSavedChange }) {
  const navigate = useNavigate();
  const location = useLocation();
  const role = getRole();
  const [match, setMatch] = useState(null);
  const [loadingMatch, setLoadingMatch] = useState(false);
  const [saving, setSaving] = useState(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const companyName = job.companyName || tx("Nhà tuyển dụng");

  const explain = async () => {
    setLoadingMatch(true);
    try {
      const res = await matchingService.getMyMatchForJob(job.id);
      if (alive.current) setMatch(res.data);
    } catch (error) {
      toast.error(getMatchingErrorMessage(error));
    } finally {
      if (alive.current) setLoadingMatch(false);
    }
  };

  const toggleSave = async () => {
    if (role !== 'CANDIDATE') {
      navigate('/auth/login', { state: { from: location.pathname + location.search } });
      return;
    }
    setSaving(true);
    try {
      await (saved ? jobService.unsaveJob(job.id) : jobService.saveJob(job.id));
      onSavedChange(job.id, !saved);
    } catch (err) {
      toast.error(err.response?.data?.message || tx("Không thể lưu tin, vui lòng thử lại."));
    } finally {
      if (alive.current) setSaving(false);
    }
  };

  const facts = [
    [Wallet, job.salaryRange || tx("Thỏa thuận"), 'font-semibold text-emerald-700'],
    [MapPin, [job.location || tx("Chưa cập nhật"), workTypeLabel(job.workType)].filter(Boolean).join(', ')],
    job.industry && [Layers, industryLabel(job.industry)],
    [Calendar, tx("Hạn nộp: {{date}}", { date: formatDate(job.expiresAt, tx("Đang mở")) })],
  ].filter(Boolean);

  return (
    <article className="card flex max-h-[calc(100vh-7rem)] flex-col overflow-hidden" aria-label={job.title}>
      <header className="border-b border-slate-100 p-6">
        <div className="flex items-start gap-4">
          <Avatar src={job.logoUrl ? getFileUrl(job.logoUrl) : null} name={companyName} size="xl" square className="rounded-2xl" />
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-xl font-bold leading-snug tracking-tight text-slate-900">{job.title}</h2>
            {/* Công ty đang chờ duyệt lại hồ sơ thì trang công ty tạm ẩn: không dẫn tới trang 404 */}
            {job.companyPageAvailable === false ? (
              <p className="mt-1 text-sm font-medium text-slate-600">{companyName}</p>
            ) : (
              <Link to={`/companies/${job.companyId}`} className="mt-1 inline-block text-sm font-medium text-slate-600 hover:text-brand-700">
                {companyName}
              </Link>
            )}
          </div>
        </div>
        <ul className="mt-4 grid gap-x-6 gap-y-2 text-sm text-slate-600 xl:grid-cols-2">
          {facts.map(([Icon, text, tone]) => (
            <li key={text} className={`flex items-center gap-2 ${tone || ''}`}>
              <Icon className="h-4 w-4 shrink-0 text-slate-400" /> {text}
            </li>
          ))}
        </ul>
        <div className="mt-5 flex gap-2">
          <Link to={`/jobs/${job.id}`} className={buttonClasses({ className: 'flex-1' })}>
            {role === 'CANDIDATE' || !role ? tx("Mở tin và ứng tuyển") : tx("Mở tin")} <ArrowRight className="h-4 w-4" />
          </Link>
          {(role === 'CANDIDATE' || !role) && (
            <Button variant="outline" onClick={toggleSave} isLoading={saving} aria-pressed={saved}>
              {!saving && <Heart key={String(saved)} className={`h-4 w-4 ${saved ? 'pop fill-rose-500 text-rose-500' : ''}`} />}
              {saved ? tx("Đã lưu tin") : tx("Lưu tin")}
            </Button>
          )}
        </div>
      </header>

      <div className="flex-1 space-y-7 overflow-y-auto overscroll-contain p-6">
        {score != null && (
          <section>
            {match ? <MatchScoreCard match={match} compact /> : (
              <div className="flex flex-wrap items-center gap-3">
                <MatchScoreBadge score={score} />
                <span className={`text-sm font-semibold ${getMatchLevel(score).text}`}>{getMatchLevel(score).label}</span>
                <Button variant="ghost" size="sm" onClick={explain} isLoading={loadingMatch} className="ml-auto">
                  {!loadingMatch && <Sparkles className="h-4 w-4 text-brand-600" />} {tx("Vì sao được điểm này?")}
                </Button>
              </div>
            )}
          </section>
        )}
        <section>
          <h3 className="text-base font-semibold text-slate-900">{tx("Mô tả công việc")}</h3>
          <div className={PROSE} dangerouslySetInnerHTML={richTextHtml(job.description)} />
        </section>
        {job.requirements && (
          <section>
            <h3 className="text-base font-semibold text-slate-900">{tx("Yêu cầu ứng viên")}</h3>
            <div className={PROSE} dangerouslySetInnerHTML={richTextHtml(job.requirements)} />
          </section>
        )}
      </div>
    </article>
  );
}
