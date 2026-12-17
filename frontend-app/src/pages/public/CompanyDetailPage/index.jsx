import React, { useState, useEffect, useMemo } from "react";
import { useParams, Link, useNavigate, useLocation } from "react-router-dom";
import {
  MapPin, Globe, Briefcase, ExternalLink, Building2, Heart, BadgeCheck,
  ArrowLeft, Share2, Check, Clock3, Search, Users, Calendar,
} from "lucide-react";
import toast from "react-hot-toast";
import { isLoggedIn } from "@/features/auth/session";
import jobService from "../../../features/job/jobService";
import employerService from "../../../features/employer/employerService";
import JobCard from "../../../components/shared/JobCard";
import { tx } from "@/i18n";
import { CompanyLogo, companySizeLabel, hostOf, withProtocol } from "@/components/company/companyMeta";

const PAGE_SIZE = 10;
const WORK_TYPE_LABEL = {
  FULL_TIME: tx("Toàn thời gian"),
  PART_TIME: tx("Bán thời gian"),
  INTERNSHIP: tx("Thực tập"),
  REMOTE: tx("Từ xa"),
};

function Skeleton() {
  return (
    <div className="mx-auto max-w-6xl animate-pulse px-4 py-6 sm:px-6">
      <div className="card overflow-hidden">
        <div className="h-36 bg-slate-200" />
        <div className="flex gap-5 px-6 pb-6">
          <div className="-mt-12 h-28 w-28 rounded-2xl bg-slate-200" />
          <div className="flex-1 space-y-3 pt-4">
            <div className="h-6 w-2/3 rounded bg-slate-200" />
            <div className="h-4 w-1/3 rounded bg-slate-200" />
          </div>
        </div>
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="card h-64" />
        <div className="card h-48" />
      </div>
    </div>
  );
}

export default function CompanyDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [company, setCompany] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [totalJobs, setTotalJobs] = useState(0);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [liking, setLiking] = useState(false);
  const [copied, setCopied] = useState(false);
  const [keyword, setKeyword] = useState("");

  const loadJobs = async (companyId, nextPage) => {
    const res = await jobService.getPublicJobsByCompany(companyId, nextPage, PAGE_SIZE);
    const data = res.data || {};
    const content = data.content || data.items || (Array.isArray(data) ? data : []);
    setJobs((prev) => (nextPage === 0 ? content : [...prev, ...content]));
    setTotalJobs(data.totalElements ?? content.length);
    setHasMore(data.totalPages != null ? nextPage + 1 < data.totalPages : false);
    setPage(nextPage);
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setIsLoading(true);
      setError(null);
      try {
        const profile = (await jobService.getCompanyProfile(id)).data;
        if (cancelled) return;
        setCompany(profile);
        try {
          await loadJobs(profile.id, 0);
        } catch {
          setJobs([]);
        }
      } catch {
        if (!cancelled) setError(tx("Không thể tải thông tin công ty. Có thể công ty này không tồn tại."));
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [id]);

  // Tổng hợp từ các tin đang tuyển: địa điểm và hình thức làm việc
  const { locations, workTypes } = useMemo(() => {
    const loc = new Map();
    const wt = new Map();
    jobs.forEach((j) => {
      if (j.location) loc.set(j.location, (loc.get(j.location) || 0) + 1);
      if (j.workType && WORK_TYPE_LABEL[j.workType]) wt.set(j.workType, (wt.get(j.workType) || 0) + 1);
    });
    return {
      locations: [...loc.entries()].sort((a, b) => b[1] - a[1]),
      workTypes: [...wt.entries()].sort((a, b) => b[1] - a[1]),
    };
  }, [jobs]);

  const visibleJobs = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    if (!kw) return jobs;
    return jobs.filter((j) => `${j.title} ${j.location || ""}`.toLowerCase().includes(kw));
  }, [jobs, keyword]);

  const handleLike = async () => {
    if (!isLoggedIn()) {
      navigate("/auth/login", { state: { from: location } });
      return;
    }
    if (liking) return;
    setLiking(true);
    const prev = company;
    setCompany((c) => ({
      ...c,
      isLiked: !c.isLiked,
      likeCount: Math.max(0, (c.likeCount || 0) + (c.isLiked ? -1 : 1)),
    }));
    try {
      await employerService.likeCompany(company.id);
    } catch {
      setCompany(prev);
      toast.error(tx("Không thực hiện được, thử lại."));
    } finally {
      setLiking(false);
    }
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(tx("Không sao chép được liên kết."));
    }
  };

  if (isLoading) return <Skeleton />;

  if (error || !company) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
        <span className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 text-slate-400">
          <Building2 className="h-8 w-8" />
        </span>
        <p className="text-lg font-medium text-slate-700">{error || tx("Không tìm thấy doanh nghiệp này!")}</p>
        <Link to="/companies" className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:underline">
          <ArrowLeft className="h-4 w-4" /> {tx("Quay lại danh sách công ty")}
        </Link>
      </div>
    );
  }

  const verified = company.verificationStatus === "APPROVED";
  const jobCount = totalJobs || company.activeJobsCount || 0;
  const facts = [
    company.industry,
    company.companySize && companySizeLabel(company.companySize),
    company.foundedYear && tx("Thành lập {{year}}", { year: company.foundedYear }),
  ].filter(Boolean);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 px-4 py-6 sm:px-6">
      <Link to="/companies" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-600">
        <ArrowLeft className="h-4 w-4" /> {tx("Danh sách công ty")}
      </Link>

      {/* ── Đầu trang ─────────────────────────────── */}
      <section className="card overflow-hidden">
        <div className="theme-light relative h-28 overflow-hidden bg-gradient-to-r from-brand-700 via-brand-500 to-accent-500 sm:h-36">
          <div className="absolute -right-10 -top-16 h-56 w-56 rounded-full bg-white/10" />
          <div className="absolute right-40 top-10 h-32 w-32 rounded-full bg-white/10" />
        </div>
        <div className="flex flex-col gap-4 px-5 pb-6 sm:flex-row sm:items-start sm:gap-6 sm:px-8">
          <CompanyLogo company={company} className="-mt-12 h-24 w-24 sm:-mt-14 sm:h-28 sm:w-28" />
          <div className="min-w-0 flex-1 sm:pt-5">
            <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold text-slate-900 sm:text-3xl">
              <span className="min-w-0 break-words">{company.companyName}</span>
              {verified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200">
                  <BadgeCheck className="h-3.5 w-3.5" /> {tx("Đã xác minh")}
                </span>
              )}
            </h1>
            {facts.length > 0 && <p className="mt-1 text-sm text-slate-500">{facts.join(" · ")}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <Briefcase className="h-4 w-4 text-slate-400" />
                {tx("{{n}} việc đang tuyển", { n: jobCount })}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Heart className="h-4 w-4 text-slate-400" />
                {tx("{{n}} lượt thích", { n: company.likeCount || 0 })}
              </span>
              {company.website && (
                <a
                  href={withProtocol(company.website)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-brand-600 hover:underline"
                >
                  <Globe className="h-4 w-4" /> {hostOf(company.website)}
                </a>
              )}
            </div>
          </div>
          <div className="flex shrink-0 gap-2 sm:pt-5">
            <button
              type="button"
              onClick={handleLike}
              disabled={liking}
              aria-pressed={!!company.isLiked}
              className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${
                company.isLiked
                  ? "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                  : "border-slate-200 bg-surface text-slate-700 hover:border-rose-300 hover:text-rose-600"
              }`}
            >
              <Heart className={`h-4 w-4 ${company.isLiked ? "fill-current" : ""}`} />
              {company.isLiked ? tx("Đã thích") : tx("Thích")}
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-surface px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:border-brand-300 hover:text-brand-600"
              title={tx("Sao chép liên kết")}
            >
              {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Share2 className="h-4 w-4" />}
              <span className="hidden sm:inline">{copied ? tx("Đã sao chép") : tx("Chia sẻ")}</span>
            </button>
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* ── Cột chính ─────────────────────────────── */}
        <div className="min-w-0 space-y-5">
          <section className="card p-5 sm:p-6">
            <h2 className="flex items-center gap-2.5 text-base font-semibold text-slate-900">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                <Building2 className="h-4 w-4" />
              </span>
              {tx("Giới thiệu công ty")}
            </h2>
            {company.description ? (
              <p className="mt-4 whitespace-pre-wrap leading-relaxed text-slate-700">{company.description}</p>
            ) : (
              <p className="mt-4 text-sm text-slate-400">{tx("Công ty này chưa cập nhật bài giới thiệu.")}</p>
            )}
          </section>

          <section id="jobs" className="card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="flex items-center gap-2.5 text-base font-semibold text-slate-900">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                  <Briefcase className="h-4 w-4" />
                </span>
                {tx("Việc làm đang tuyển")}
                <span className="text-sm font-normal text-slate-400">· {jobCount}</span>
              </h2>
              {jobs.length > 3 && (
                <label className="relative w-full sm:w-60">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                    placeholder={tx("Lọc theo tên, địa điểm...")}
                    className="w-full rounded-lg border border-slate-200 bg-surface py-2 pl-9 pr-3 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                  />
                </label>
              )}
            </div>

            {jobs.length === 0 ? (
              <div className="mt-4 flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-200 px-4 py-10 text-center">
                <Briefcase className="h-8 w-8 text-slate-300" />
                <p className="text-sm font-medium text-slate-600">{tx("Doanh nghiệp này hiện chưa có tin tuyển dụng nào.")}</p>
                <p className="text-xs text-slate-400">{tx("Bấm Thích để theo dõi và quay lại sau nhé.")}</p>
              </div>
            ) : visibleJobs.length === 0 ? (
              <p className="mt-4 py-6 text-center text-sm text-slate-400">{tx("Không có việc làm khớp với từ khoá.")}</p>
            ) : (
              <div className="mt-4 space-y-3">
                {visibleJobs.map((job) => (
                  <JobCard key={job.id} job={{ ...job, companyName: job.companyName || company.companyName, logoUrl: job.logoUrl || company.logoUrl }} />
                ))}
              </div>
            )}

            {hasMore && !keyword && (
              <button
                type="button"
                disabled={loadingMore}
                onClick={async () => {
                  setLoadingMore(true);
                  try { await loadJobs(company.id, page + 1); } finally { setLoadingMore(false); }
                }}
                className="mt-4 w-full rounded-xl border border-dashed border-slate-300 px-3 py-2.5 text-sm font-medium text-brand-700 transition-colors hover:border-brand-400 hover:bg-brand-50 disabled:opacity-60"
              >
                {loadingMore ? tx("Đang tải...") : tx("Xem thêm việc làm")}
              </button>
            )}
          </section>
        </div>

        {/* ── Cột phụ ─────────────────────────────── */}
        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <section className="card p-5">
            <h2 className="text-sm font-semibold text-slate-900">{tx("Thông tin chung")}</h2>
            <dl className="mt-3 space-y-3 text-sm">
              {company.website && (
                <div className="flex items-start gap-3">
                  <Globe className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  <div className="min-w-0">
                    <dt className="text-xs text-slate-400">Website</dt>
                    <dd>
                      <a href={withProtocol(company.website)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 break-all font-medium text-brand-600 hover:underline">
                        {hostOf(company.website)} <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    </dd>
                  </div>
                </div>
              )}
              {company.industry && (
                <div className="flex items-start gap-3">
                  <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  <div>
                    <dt className="text-xs text-slate-400">{tx("Lĩnh vực")}</dt>
                    <dd className="font-medium text-slate-800">{company.industry}</dd>
                  </div>
                </div>
              )}
              {company.companySize && (
                <div className="flex items-start gap-3">
                  <Users className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  <div>
                    <dt className="text-xs text-slate-400">{tx("Quy mô")}</dt>
                    <dd className="font-medium text-slate-800">{companySizeLabel(company.companySize)}</dd>
                  </div>
                </div>
              )}
              {company.foundedYear && (
                <div className="flex items-start gap-3">
                  <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  <div>
                    <dt className="text-xs text-slate-400">{tx("Năm thành lập")}</dt>
                    <dd className="font-medium text-slate-800">{company.foundedYear}</dd>
                  </div>
                </div>
              )}
              {company.address && (
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  <div className="min-w-0">
                    <dt className="text-xs text-slate-400">{tx("Trụ sở")}</dt>
                    <dd className="font-medium text-slate-800">{company.address}</dd>
                  </div>
                </div>
              )}
              <div className="flex items-start gap-3">
                <Briefcase className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div>
                  <dt className="text-xs text-slate-400">{tx("Đang tuyển")}</dt>
                  <dd className="font-medium text-slate-800">{tx("{{n}} vị trí", { n: jobCount })}</dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <BadgeCheck className={`mt-0.5 h-4 w-4 shrink-0 ${verified ? "text-emerald-500" : "text-slate-400"}`} />
                <div>
                  <dt className="text-xs text-slate-400">{tx("Hồ sơ doanh nghiệp")}</dt>
                  <dd className="font-medium text-slate-800">{verified ? tx("Đã được Worklify xác minh") : tx("Chưa xác minh")}</dd>
                </div>
              </div>
            </dl>
          </section>

          {locations.length > 0 && (
            <section className="card p-5">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <MapPin className="h-4 w-4 text-rose-500" /> {tx("Địa điểm làm việc")}
              </h2>
              <ul className="mt-3 space-y-2 text-sm">
                {locations.map(([loc, n]) => (
                  <li key={loc} className="flex items-center justify-between gap-2">
                    <span className="truncate text-slate-700">{loc}</span>
                    <span className="shrink-0 text-xs text-slate-400">{tx("{{n}} tin", { n })}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {workTypes.length > 0 && (
            <section className="card p-5">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Clock3 className="h-4 w-4 text-brand-500" /> {tx("Hình thức làm việc")}
              </h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {workTypes.map(([wt, n]) => (
                  <span key={wt} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                    {WORK_TYPE_LABEL[wt]} · {n}
                  </span>
                ))}
              </div>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
