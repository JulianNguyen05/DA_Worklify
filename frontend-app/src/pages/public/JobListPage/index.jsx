import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, MapPin, SearchX, Wallet, AlertTriangle, RotateCw } from 'lucide-react';
import jobService from '../../../features/job/jobService';
import Button from '../../../components/common/Button';
import Select from '../../../components/common/Select';
import { Skeleton } from '../../../components/common/Spinner';
import EmptyState from '../../../components/common/EmptyState';
import JobCard from '../../../components/shared/JobCard';
import Pagination from '../../../components/common/Pagination';
import { tx } from "@/i18n";
import { JOB_INDUSTRIES, industryLabel } from "@/components/shared/jobLabels";

// Giá trị gửi API giữ tiếng Việt (khớp JobIndustry ở backend), chỉ nhãn được dịch
const INDUSTRY_OPTIONS = [
  { value: '', label: tx("Mọi lĩnh vực") },
  ...JOB_INDUSTRIES.map((v) => ({ value: v, label: industryLabel(v) })),
];

const WORK_TYPE_OPTIONS = [
  { value: '', label: tx("Mọi hình thức") },
  { value: 'FULL_TIME', label: tx("Toàn thời gian") },
  { value: 'PART_TIME', label: tx("Bán thời gian") },
  { value: 'INTERNSHIP', label: tx("Thực tập") },
  { value: 'REMOTE', label: tx("Làm từ xa") },
];

// Khoảng lương (triệu VNĐ/tháng) → salaryMin/salaryMax gửi backend
const SALARY_OPTIONS = [
  { value: '', label: tx("Mọi mức lương") },
  { value: '0-10', label: tx("Dưới 10 triệu") },
  { value: '10-15', label: tx("10 - 15 triệu") },
  { value: '15-25', label: tx("15 - 25 triệu") },
  { value: '25-35', label: tx("25 - 35 triệu") },
  { value: '35-', label: tx("Trên 35 triệu") },
];

const salaryToParams = (range) => {
  if (!range) return {};
  const [min, max] = range.split('-');
  return { salaryMin: min || undefined, salaryMax: max || undefined };
};

const FILTER_KEYS = ['keyword', 'location', 'industry', 'workType', 'salary'];

export default function JobListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const current = Object.fromEntries(FILTER_KEYS.map((k) => [k, searchParams.get(k) || '']));
  const pageParam = parseInt(searchParams.get('page')) || 1;

  const [filterForm, setFilterForm] = useState({ keyword: current.keyword, location: current.location });
  const [jobs, setJobs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [pageData, setPageData] = useState({ totalElements: 0, totalPages: 0, currentPage: 1 });

  // Cập nhật URL (nguồn sự thật của bộ lọc); đổi bộ lọc thì về trang 1
  const updateParams = (patch, page = 1) => {
    const next = { ...current, ...patch };
    const params = {};
    FILTER_KEYS.forEach((k) => { if (next[k]) params[k] = next[k]; });
    params.page = String(page);
    setSearchParams(params);
  };

  useEffect(() => {
    setFilterForm({ keyword: current.keyword, location: current.location });
    // Đổi bộ lọc nhanh có thể làm response cũ về sau response mới: bỏ qua response của lần gọi đã bị thay.
    let cancelled = false;
    const fetchJobs = async () => {
      setIsLoading(true);
      setLoadError(false);
      try {
        const res = await jobService.searchJobs(
          {
            keyword: current.keyword,
            location: current.location,
            workType: current.workType,
            industry: current.industry,
            ...salaryToParams(current.salary),
          },
          pageParam - 1, // backend đếm trang từ 0
          10,
        );
        if (cancelled) return;
        const data = res?.data || {};
        setJobs(data.content || []);
        setPageData({
          totalElements: data.totalElements || 0,
          totalPages: data.totalPages || 0,
          currentPage: pageParam,
        });
      } catch {
        if (cancelled) return;
        setJobs([]);
        setPageData({ totalElements: 0, totalPages: 0, currentPage: pageParam });
        setLoadError(true);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    fetchJobs();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, reloadKey]);

  const handleFilterSubmit = (e) => {
    e.preventDefault();
    updateParams({ keyword: filterForm.keyword.trim(), location: filterForm.location.trim() });
  };

  const handlePageChange = (newPage) => updateParams({}, newPage);

  const hasFilter = FILTER_KEYS.some((k) => current[k]);

  return (
    <div>
      {/* ================= THANH TÌM KIẾM ================= */}
      <section className="border-b border-slate-200 bg-surface">
        <div className="page-container py-8 sm:py-10">
          <p className="eyebrow">{tx("Việc làm")}</p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {tx("Tìm công việc phù hợp với bạn")}
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            {tx("Khám phá cơ hội việc làm từ các doanh nghiệp đã được xác minh.")}
          </p>

          <form
            onSubmit={handleFilterSubmit}
            className="card mt-6 flex flex-col gap-2 p-2 md:flex-row md:items-center"
          >
            <label className="flex flex-1 items-center gap-2.5 rounded-lg px-3 py-2 focus-within:bg-slate-50">
              <Search className="h-[18px] w-[18px] shrink-0 text-slate-400" />
              <input
                type="text"
                className="w-full bg-transparent text-[15px] text-slate-900 placeholder-slate-400 focus:outline-none"
                placeholder={tx("Tên công việc, kỹ năng, công ty...")}
                value={filterForm.keyword}
                onChange={(e) => setFilterForm({ ...filterForm, keyword: e.target.value })}
              />
            </label>
            <div className="hidden h-6 w-px bg-slate-200 md:block" />
            <label className="flex flex-1 items-center gap-2.5 rounded-lg px-3 py-2 focus-within:bg-slate-50">
              <MapPin className="h-[18px] w-[18px] shrink-0 text-slate-400" />
              <input
                type="text"
                className="w-full bg-transparent text-[15px] text-slate-900 placeholder-slate-400 focus:outline-none"
                placeholder={tx("Tỉnh/Thành phố...")}
                value={filterForm.location}
                onChange={(e) => setFilterForm({ ...filterForm, location: e.target.value })}
              />
            </label>
            <Button type="submit" size="lg" className="w-full md:w-auto">
              <Search className="h-4 w-4" /> {tx("Tìm việc")}
            </Button>
          </form>
        </div>
      </section>

      {/* ================= DANH SÁCH ================= */}
      <div className="page-container py-8">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-600">
            {isLoading ? tx("Đang tìm kiếm...") : loadError ? null : (
              <>{tx("Tìm thấy")} <b className="font-semibold text-slate-900">{pageData.totalElements}</b> {tx("việc làm phù hợp")}</>
            )}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Select
              aria-label={tx("Lĩnh vực")}
              name="industry"
              options={INDUSTRY_OPTIONS}
              value={current.industry}
              onChange={(e) => updateParams({ industry: e.target.value })}
              wrapperClassName="sm:w-52"
            />
            <Select
              aria-label={tx("Hình thức làm việc")}
              name="workType"
              options={WORK_TYPE_OPTIONS}
              value={current.workType}
              onChange={(e) => updateParams({ workType: e.target.value })}
              wrapperClassName="sm:w-44"
            />
            <div className="flex items-center gap-2 sm:w-48">
              <Wallet className="hidden h-4 w-4 shrink-0 text-slate-400 sm:block" />
              <Select
                aria-label={tx("Mức lương")}
                name="salary"
                options={SALARY_OPTIONS}
                value={current.salary}
                onChange={(e) => updateParams({ salary: e.target.value })}
              />
            </div>
            {hasFilter && (
              <Button variant="ghost" size="sm" onClick={() => setSearchParams({})}>
                {tx("Xóa lọc")}
              </Button>
            )}
          </div>
        </div>

        {isLoading ? (
          <div className="flex flex-col gap-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="card flex items-center gap-4 p-5">
                <Skeleton className="h-12 w-12 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-3 w-1/3" />
                  <Skeleton className="h-3 w-2/3" />
                </div>
              </div>
            ))}
          </div>
        ) : loadError ? (
          <div className="card">
            <EmptyState
              icon={AlertTriangle}
              tone="danger"
              title={tx("Không tải được danh sách việc làm")}
              description={tx("Kết nối tới máy chủ bị gián đoạn. Vui lòng thử lại.")}
              action={<Button variant="outline" onClick={() => setReloadKey((k) => k + 1)}><RotateCw className="h-4 w-4" />{tx("Thử lại")}</Button>}
            />
          </div>
        ) : jobs.length === 0 ? (
          <div className="card border-dashed">
            <EmptyState
              icon={SearchX}
              title={tx("Chưa tìm thấy công việc phù hợp")}
              description={tx("Thử thay đổi từ khóa, xóa bớt bộ lọc hoặc kiểm tra lỗi chính tả để xem thêm cơ hội khác.")}
              action={
                <Button
                  variant="outline"
                  onClick={() => setSearchParams({})}
                >
                  {tx("Xóa tất cả bộ lọc")}
                </Button>
              }
            />
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {jobs.map(job => <JobCard key={job.id} job={job} />)}
          </div>
        )}

        {!isLoading && !loadError && pageData.totalPages > 1 && (
          <Pagination
            currentPage={pageData.currentPage}
            totalPages={pageData.totalPages}
            onPageChange={handlePageChange}
          />
        )}
      </div>
    </div>
  );
}
