import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, MapPin, SearchX, RotateCw, AlertTriangle, SlidersHorizontal, Sparkles } from 'lucide-react';
import jobService from '../../../features/job/jobService';
import Button from '../../../components/common/Button';
import Select from '../../../components/common/Select';
import { Skeleton } from '../../../components/common/Spinner';
import EmptyState from '../../../components/common/EmptyState';
import JobCard from '../../../components/shared/JobCard';
import Pagination from '../../../components/common/Pagination';
import PageHeader from '../../../components/common/PageHeader';
import Tabs from '../../../components/common/Tabs';
import matchingService, { getMatchingErrorMessage } from '../../../features/matching/matchingService';
import { getRole } from '../../../features/auth/session';
import useMediaQuery from '@/utils/useMediaQuery';
import JobPreview from './JobPreview';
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
const SELECT_KEYS = ['industry', 'workType', 'salary']; // nằm sau nút "Bộ lọc" trên điện thoại
const PAGE_SIZE = 10;

const SORT_TABS = [
  { value: '', label: tx("Mới nhất") },
  { value: 'match', label: tx("Hợp với tôi"), icon: Sparkles },
];

export default function JobListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const current = Object.fromEntries(FILTER_KEYS.map((k) => [k, searchParams.get(k) || '']));
  const pageParam = Math.max(parseInt(searchParams.get('page')) || 1, 1);
  const isCandidate = getRole() === 'CANDIDATE';
  const sort = isCandidate && searchParams.get('sort') === 'match' ? 'match' : '';
  // Màn hình rộng: bấm tin thì xem ngay ở cột phải, tin đang xem nằm ở ?job= để quay lại đúng chỗ
  const isWide = useMediaQuery('(min-width: 1024px)');
  const [showFilters, setShowFilters] = useState(false);
  const [scores, setScores] = useState({});
  const [profileEmpty, setProfileEmpty] = useState(false);
  const [rankedOutOf, setRankedOutOf] = useState(0); // số tin khớp bộ lọc khi nhiều hơn số tin AI chấm
  const [savedIds, setSavedIds] = useState(() => new Set());

  const [filterForm, setFilterForm] = useState({ keyword: current.keyword, location: current.location });
  const [jobs, setJobs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(''); // câu báo lỗi, '' = không lỗi
  const [reloadKey, setReloadKey] = useState(0);
  const [pageData, setPageData] = useState({ totalElements: 0, totalPages: 0, currentPage: 1 });

  // Cập nhật URL (nguồn sự thật của bộ lọc); đổi bộ lọc thì về trang 1
  const updateParams = (patch, page = 1) => {
    const next = { ...current, sort, ...patch };
    const params = {};
    [...FILTER_KEYS, 'sort'].forEach((k) => { if (next[k]) params[k] = next[k]; });
    params.page = String(page);
    setSearchParams(params);
  };

  const queryKey = JSON.stringify([current, pageParam, sort]);
  useEffect(() => {
    setFilterForm({ keyword: current.keyword, location: current.location });
    // Đổi bộ lọc nhanh có thể làm response cũ về sau response mới: bỏ qua response của lần gọi đã bị thay.
    let cancelled = false;
    const filters = {
      keyword: current.keyword,
      location: current.location,
      workType: current.workType,
      industry: current.industry,
      ...salaryToParams(current.salary),
    };
    const show = (data) => {
      setJobs(data?.content || []);
      setPageData({ totalElements: data?.totalElements || 0, totalPages: data?.totalPages || 0, currentPage: pageParam });
    };
    const fetchJobs = async () => {
      setIsLoading(true);
      setLoadError('');
      setScores({});
      setRankedOutOf(0);
      try {
        if (sort === 'match') {
          const { data } = await matchingService.searchJobsByScore(filters, pageParam - 1, PAGE_SIZE);
          if (cancelled) return;
          show(data.jobs);
          setScores(data.scores || {});
          setRankedOutOf(data.totalFound > data.jobs.totalElements ? data.totalFound : 0);
        } else {
          const res = await jobService.searchJobs(filters, pageParam - 1, PAGE_SIZE); // backend đếm trang từ 0
          if (cancelled) return;
          show(res?.data);
        }
      } catch (error) {
        if (cancelled) return;
        show(null);
        setLoadError(sort === 'match' ? getMatchingErrorMessage(error) : tx("Kết nối tới máy chủ bị gián đoạn. Vui lòng thử lại."));
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    fetchJobs();
    // Danh sách hiện trước, điểm điền vào sau; AI tắt thì trang vẫn dùng bình thường, chỉ không có điểm
    if (isCandidate && sort !== 'match') {
      matchingService.getMyJobScores(filters, pageParam - 1, PAGE_SIZE)
        .then(({ data }) => {
          if (cancelled) return;
          setScores(data.scores || {});
          setProfileEmpty(!data.profileReady);
        })
        .catch(() => {});
    }
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey, reloadKey]);

  useEffect(() => {
    if (!isCandidate) return;
    jobService.getSavedJobIds().then((res) => setSavedIds(new Set(res.data || []))).catch(() => {});
  }, [isCandidate]);

  const changeSaved = (id, saved) => setSavedIds((prev) => {
    const next = new Set(prev);
    if (saved) next.add(id); else next.delete(id);
    return next;
  });

  const selectedJob = jobs.find((j) => String(j.id) === searchParams.get('job')) || jobs[0];
  const selectJob = (job) => setSearchParams((prev) => {
    const next = new URLSearchParams(prev);
    next.set('job', job.id);
    return next;
  }, { replace: true, preventScrollReset: true });

  const handleFilterSubmit = (e) => {
    e.preventDefault();
    updateParams({ keyword: filterForm.keyword.trim(), location: filterForm.location.trim() });
  };

  const handlePageChange = (newPage) => {
    updateParams({}, newPage);
    window.scrollTo(0, 0);
  };

  const hasFilter = FILTER_KEYS.some((k) => current[k]);
  const selectCount = SELECT_KEYS.filter((k) => current[k]).length;
  const clearFilters = () => setSearchParams(sort ? { sort } : {});

  return (
    <div className="page-container pt-8">
      <PageHeader
        title={tx("Tìm công việc phù hợp với bạn")}
        description={tx("Khám phá cơ hội việc làm từ các doanh nghiệp đã được xác minh.")}
        className="sm:flex-col sm:items-stretch"
        actions={
          <form
            onSubmit={handleFilterSubmit}
            className="mt-2 flex w-full flex-col gap-2 rounded-3xl border border-slate-300 bg-surface p-2 shadow-raised md:flex-row md:items-center"
          >
            <label className="flex flex-1 items-center gap-2.5 rounded-full px-3 py-2 focus-within:bg-slate-50">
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
            <label className="flex flex-1 items-center gap-2.5 rounded-full px-3 py-2 focus-within:bg-slate-50">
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
        }
      />

      {/* ================= DANH SÁCH ================= */}
      <div className="py-8">
        <div className="mb-5 space-y-4">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {isCandidate && (
                <Tabs variant="pills" items={SORT_TABS} value={sort} onChange={(value) => updateParams({ sort: value })} />
              )}
              <Button
                variant="outline"
                className="sm:hidden"
                aria-expanded={showFilters}
                aria-controls="job-filters"
                onClick={() => setShowFilters((v) => !v)}
              >
                <SlidersHorizontal className="h-4 w-4" /> {tx("Bộ lọc")}
                {selectCount > 0 && <span className="rounded-full bg-brand-600 px-1.5 text-xs text-white tabular-nums">{selectCount}</span>}
              </Button>
            </div>
            <div id="job-filters" className={`flex-col gap-2 sm:flex sm:flex-row sm:items-center lg:ml-auto ${showFilters ? 'flex' : 'hidden'}`}>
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
              <Select
                aria-label={tx("Mức lương")}
                name="salary"
                options={SALARY_OPTIONS}
                value={current.salary}
                onChange={(e) => updateParams({ salary: e.target.value })}
                wrapperClassName="sm:w-44"
              />
              {hasFilter && <Button variant="ghost" size="sm" onClick={clearFilters}>{tx("Xóa lọc")}</Button>}
            </div>
          </div>
          <p className="text-sm text-slate-600">
            {isLoading ? tx("Đang tìm kiếm...") : loadError ? null : (
              <>{tx("Tìm thấy")} <b className="font-semibold text-slate-900">{rankedOutOf || pageData.totalElements}</b> {tx("việc làm phù hợp")}</>
            )}
            {!isLoading && rankedOutOf > 0 && <>. {tx("AI chỉ chấm {{n}} tin mới nhất trong số này.", { n: pageData.totalElements })}</>}
            {isCandidate && profileEmpty && sort !== 'match' && (
              <> <Link to="/candidate/profile" className="font-medium text-brand-600 hover:text-brand-700">{tx("Điền hồ sơ để thấy điểm phù hợp của từng tin")}</Link></>
            )}
          </p>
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
              description={loadError}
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
                  onClick={clearFilters}
                >
                  {tx("Xóa tất cả bộ lọc")}
                </Button>
              }
            />
          </div>
        ) : (
          <div className="items-start gap-6 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
            <div>
              <div className="flex flex-col gap-3">
                {jobs.map((job) => (
                  <JobCard
                    key={job.id}
                    job={job}
                    score={scores[job.id]}
                    selected={isWide && job.id === selectedJob?.id}
                    onSelect={isWide ? selectJob : undefined}
                  />
                ))}
              </div>
              {pageData.totalPages > 1 && (
                <Pagination
                  currentPage={pageData.currentPage}
                  totalPages={pageData.totalPages}
                  onPageChange={handlePageChange}
                />
              )}
            </div>
            {isWide && selectedJob && (
              <div className="sticky top-20">
                <JobPreview
                  key={selectedJob.id}
                  job={selectedJob}
                  score={scores[selectedJob.id]}
                  saved={savedIds.has(selectedJob.id)}
                  onSavedChange={changeSaved}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
