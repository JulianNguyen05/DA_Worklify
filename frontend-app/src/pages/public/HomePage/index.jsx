import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowRight, Briefcase, MapPin, Wallet } from 'lucide-react';
import jobService from '../../../features/job/jobService';
import employerService from '../../../features/employer/employerService';
import { buttonClasses } from '../../../components/common/Button';
import Avatar from '../../../components/common/Avatar';
import { Skeleton } from '../../../components/common/Spinner';
import { getFileUrl } from '../../../utils/fileUrl';
import CountUp from '@/components/common/CountUp';
import { tx } from "@/i18n";
import { isLoggedIn } from "@/features/auth/session";
import GuestIntro from "./GuestIntro";
import JobSearchForm, { PopularKeywords } from "./JobSearchForm";
import GuestScenes from "./GuestScenes";
import { CATEGORIES } from "./homeContent";
import ThreadArt from "@/components/common/Threads/ThreadArt";

function SectionTitle({ children }) {
  return <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900 sm:text-4xl">{children}</h2>;
}

export default function HomePage() {
  const navigate = useNavigate();
  // Khách chưa đăng nhập thấy trang giới thiệu có chuyển động; người đã đăng nhập vào thẳng ô tìm việc
  const [isGuest] = useState(() => !isLoggedIn());
  const [latestJobs, setLatestJobs] = useState([]);
  const [counts, setCounts] = useState({ jobs: null, companies: null });
  const [isLoadingJobs, setIsLoadingJobs] = useState(true);

  // Lấy việc làm mới nhất + số liệu thật từ API công khai
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [jobsRes, companiesRes] = await Promise.allSettled([
        jobService.searchJobs({}, 0, 6),
        employerService.getAllCompanies(0, 1),
      ]);
      if (cancelled) return;
      const jobsData = jobsRes.status === 'fulfilled' ? jobsRes.value?.data : null;
      const companiesData = companiesRes.status === 'fulfilled' ? companiesRes.value?.data : null;
      setLatestJobs(jobsData?.content || []);
      setCounts({ jobs: jobsData?.totalElements ?? null, companies: companiesData?.totalElements ?? null });
      setIsLoadingJobs(false);
    })();
    return () => { cancelled = true; };
  }, []);

  if (isGuest) {
    return (
      <div className="overflow-x-clip">
        <GuestIntro counts={counts} />
        <GuestScenes jobs={latestJobs} total={counts.jobs} loading={isLoadingJobs} />
      </div>
    );
  }

  return (
    <div className="overflow-x-hidden">
      {/* ── HERO ───────────────────────────────────────────── */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-band">
        <ThreadArt className="absolute inset-y-0 right-0 hidden h-full w-1/2 lg:block" />

        <div className="page-container relative py-14 sm:py-20">
          <h1 className="title-mask max-w-[18ch] font-display text-4xl font-semibold leading-[1.1] tracking-tight text-slate-900 sm:text-6xl sm:leading-[1.06]">
            <span className="block">{tx("Tìm công việc thật sự phù hợp với bạn")}</span>
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
            {tx("Worklify kết nối ứng viên với doanh nghiệp đã xác minh, và cho bạn biết hồ sơ khớp bao nhiêu với từng vị trí trước khi ứng tuyển.")}
          </p>

          <JobSearchForm className="mt-8 max-w-3xl" />
          <PopularKeywords
            className="mt-5"
            chipClassName="border-slate-200 bg-surface text-slate-600 hover:border-brand-300 hover:text-brand-700"
          />

          <dl className="mt-10 flex gap-10">
            {/* dt đứng trước dd theo đúng ngữ nghĩa; flex-col-reverse giữ con số nằm trên nhãn */}
            <div className="flex flex-col-reverse">
              <dt className="mt-0.5 text-xs text-slate-500">{tx("Việc làm đang mở")}</dt>
              <dd className="font-display text-2xl font-bold text-slate-900 tabular-nums"><CountUp value={counts.jobs ?? '—'} /></dd>
            </div>
            <div className="flex flex-col-reverse">
              {/* Số đếm là mọi công ty đã được duyệt, không chỉ công ty đang có tin */}
              <dt className="mt-0.5 text-xs text-slate-500">{tx("Doanh nghiệp đã xác minh")}</dt>
              <dd className="font-display text-2xl font-bold text-slate-900 tabular-nums"><CountUp value={counts.companies ?? '—'} /></dd>
            </div>
          </dl>
        </div>
      </section>

      {/* ── VIỆC LÀM MỚI NHẤT ─────────────────────────────── */}
      <section className="page-container py-16 sm:py-20">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <SectionTitle>{tx("Việc làm mới nhất")}</SectionTitle>
          <Link to="/jobs" className={buttonClasses({ variant: 'outline' })}>
            {tx("Xem tất cả")} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {isLoadingJobs
            ? [0, 1, 2].map((i) => (
                <div key={i} className="card space-y-3 p-5">
                  <div className="flex gap-3">
                    <Skeleton className="h-10 w-10 rounded-lg" />
                    <div className="flex-1 space-y-2"><Skeleton className="h-4 w-3/4" /><Skeleton className="h-3 w-1/2" /></div>
                  </div>
                  <Skeleton className="h-3 w-2/3" />
                </div>
              ))
            : latestJobs.map((job) => (
                <Link key={job.id} to={`/jobs/${job.id}`} className="card card-hover group flex flex-col p-5">
                  <div className="flex items-start gap-3">
                    <Avatar src={job.logoUrl ? getFileUrl(job.logoUrl) : null} name={job.companyName || job.title} square />
                    <div className="min-w-0">
                      <h3 className="line-clamp-1 text-[15px] font-semibold text-slate-900 group-hover:text-brand-700">{job.title}</h3>
                      <p className="mt-0.5 truncate text-sm text-slate-500">{job.companyName}</p>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-slate-500">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                      <Wallet className="h-3.5 w-3.5" /> {job.salaryRange || tx("Thỏa thuận")}
                    </span>
                    {job.location && (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" /> {job.location}
                      </span>
                    )}
                  </div>
                </Link>
              ))}
        </div>
        {!isLoadingJobs && latestJobs.length === 0 && (
          <div className="card mt-8 p-10 text-center text-sm text-slate-500">
            <Briefcase className="mx-auto mb-3 h-6 w-6 text-slate-300" /> {tx("Chưa có tin tuyển dụng nào.")}
          </div>
        )}
      </section>

      {/* ── NGÀNH NGHỀ ─────────────────────────────────────── */}
      <section className="border-y border-slate-200 bg-surface">
        <div className="page-container py-16 sm:py-20">
          <SectionTitle>{tx("Khám phá theo lĩnh vực")}</SectionTitle>
          <div className="mt-10 grid grid-cols-2 gap-3 md:grid-cols-4">
            {CATEGORIES.map(({ icon: Icon, label, industry }) => (
              <button
                key={industry}
                type="button"
                onClick={() => navigate(`/jobs?industry=${encodeURIComponent(industry)}`)}
                className="card card-hover group flex items-center gap-3 p-4 text-left"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 transition-colors group-hover:bg-brand-50 group-hover:text-brand-600">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="text-sm font-medium leading-snug text-slate-800">{label}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

    </div>
  );
}
