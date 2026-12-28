import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Wallet, Clock, ChevronRight } from 'lucide-react';
import Avatar from '../../common/Avatar';
import { MatchScoreBadge, getMatchLevel } from '../MatchScore';
import { cn } from '@/utils/cn';
import { tx } from "@/i18n";
import { WORK_TYPE_LABEL } from "@/components/shared/jobLabels";
import { getFileUrl } from "@/utils/fileUrl";
import { formatDate } from '@/utils/formatDate';


/** Thẻ tin. `score`: điểm phù hợp của ứng viên; `onSelect`: bấm để xem tin ngay bên cạnh thay vì mở trang (vẫn là link nên mở tab mới được). */
export default function JobCard({ job, score, selected = false, onSelect }) {
  // Đồng bộ key JSON (camelCase / snake_case)
  const actualCompanyName = job.companyName || job.company_name;
  const actualLogoUrl = job.logoUrl || job.logo_url;
  const actualSalaryRange = job.salaryRange || job.salary_range;
  const actualCreatedAt = job.createdAt || job.created_at;

  // Backend luôn trả tên công ty; thiếu thì ghi chung chung, không hiện id kỹ thuật
  const displayName = actualCompanyName || tx("Nhà tuyển dụng");

  let displayLogo = null;
  if (actualLogoUrl) {
    displayLogo = getFileUrl(actualLogoUrl);
  }

  return (
    <Link
      to={`/jobs/${job.id}`}
      aria-current={selected || undefined}
      onClick={onSelect && ((e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        onSelect(job);
      })}
      className={cn(
        'card card-hover group flex items-start gap-4 p-4 sm:p-5',
        !onSelect && 'sm:items-center',
        selected && 'border-brand-500 ring-1 ring-brand-500',
      )}
    >
      <Avatar src={displayLogo} name={displayName} size="lg" square className="rounded-xl" />

      <div className="min-w-0 flex-1">
        <h3 className="line-clamp-2 sm:line-clamp-1 text-base font-semibold text-slate-900 transition-colors group-hover:text-brand-700">
          {job.title}
        </h3>
        <p className="mt-0.5 truncate text-sm text-slate-500">{displayName}</p>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-slate-500">
          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
            <Wallet className="h-3.5 w-3.5" />
            {actualSalaryRange || tx("Thỏa thuận")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-slate-400" />
            {job.location || tx("Chưa cập nhật")}
          </span>
          {job.workType && WORK_TYPE_LABEL[job.workType] && (
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
              {WORK_TYPE_LABEL[job.workType]}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            {formatDate(actualCreatedAt, tx("Mới nhất"))}
          </span>
        </div>
      </div>

      {score != null && (
        <MatchScoreBadge score={score} title={`${tx("Mức độ phù hợp với bạn")}: ${getMatchLevel(score).label}`} />
      )}
      {!onSelect && <ChevronRight className="hidden h-5 w-5 shrink-0 text-slate-300 transition-colors group-hover:text-brand-600 sm:block" />}
    </Link>
  );
}
