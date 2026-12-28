import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { fetchAllPages } from '@/utils/fetchAllPages';
import { Link, useSearchParams } from 'react-router-dom';
import candidateService from '../../../features/candidate/candidateService';
import applicationService from '../../../features/application/applicationService';
import toast from 'react-hot-toast';
import authService from '../../../features/auth/authService';
import Pagination from '../../../components/common/Pagination';
import PageHeader from '../../../components/common/PageHeader';
import Card from '../../../components/common/Card';
import Avatar from '../../../components/common/Avatar';
import EmptyState from '../../../components/common/EmptyState';
import Tabs from '../../../components/common/Tabs';
import Button, { buttonClasses } from '../../../components/common/Button';
import { Skeleton } from '../../../components/common/Spinner';
import { AppStatusBadge } from '../../../components/shared/StatusBadges';
import {
  Briefcase, Building2, Calendar, FileText, Search, Clock, CheckCircle2,
  XCircle, Eye, Users, ArrowUpRight, Inbox, AlertCircle, Undo2, MessageSquare,
} from 'lucide-react';
import { tx } from "@/i18n";
import { confirmDialog } from '@/components/common/ConfirmDialog';
import { cn } from '@/utils/cn';
import { getFileUrl } from '@/utils/fileUrl';
import { formatDate } from '@/utils/formatDate';
import InterviewReply from '@/components/shared/InterviewReply';

// ─── Constants ────────────────────────────────────────────────────────────────

const STATUS_CONFIG = {
  PENDING: { label: tx("Chờ phản hồi"), icon: Clock, tone: 'text-amber-600 bg-amber-50' },
  REVIEWED: { label: tx("Đã xem"), icon: Eye, tone: 'text-sky-600 bg-sky-50' },
  INTERVIEW_SCHEDULED: { label: tx("Phỏng vấn"), icon: Users, tone: 'text-violet-600 bg-violet-50' },
  ACCEPTED: { label: tx("Trúng tuyển"), icon: CheckCircle2, tone: 'text-emerald-600 bg-emerald-50' },
  REJECTED: { label: tx("Bị từ chối"), icon: XCircle, tone: 'text-rose-600 bg-rose-50' },
  // Đơn đã rút vẫn giữ trong lịch sử; NTD không còn thấy đơn này
  WITHDRAWN: { label: tx("Đã rút"), icon: Undo2, tone: 'text-slate-600 bg-slate-100' },
};

// ─── Sub-components ────────────────────────────────────────────────────────────

const StatsBar = ({ applications }) => {
  const counts = Object.keys(STATUS_CONFIG).reduce((acc, key) => {
    acc[key] = applications.filter(a => a.status === key).length;
    return acc;
  }, {});

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {Object.entries(STATUS_CONFIG).map(([key, cfg]) => {
        const Icon = cfg.icon;
        return (
          <div key={key} className="card flex items-center gap-3 p-4">
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${cfg.tone}`}>
              <Icon className="h-[18px] w-[18px]" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-xl font-bold leading-none text-slate-900 tabular-nums">{counts[key] || 0}</p>
              <p className="mt-1 truncate text-xs text-slate-500">{cfg.label}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
};

const ApplicationCard = ({ app, onWithdraw, isWithdrawing, onUpdated, focused }) => {
  const formattedDate = formatDate(app.appliedAt, '—');

  return (
    // Lịch phỏng vấn có nút và link riêng nên nằm ngoài <Link> tới trang tin
    <div id={`application-${app.id}`} className={cn('card card-hover scroll-mt-24', focused && 'ring-2 ring-brand-500')}>
    <Link to={`/jobs/${app.jobId}`} className="group flex flex-col gap-3 p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
      <div className="flex min-w-0 flex-1 items-start gap-4 sm:items-center">
        <Avatar src={app.companyLogo ? getFileUrl(app.companyLogo) : null} name={app.companyName} size="lg" square className="rounded-xl" />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[15px] font-semibold text-slate-900 group-hover:text-brand-700">
            {app.jobTitle || tx("Vị trí không xác định")}
          </h3>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-slate-500">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
              <Building2 className="h-3.5 w-3.5 text-slate-400" />
              {app.companyName || tx("Công ty")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              {formattedDate}
            </span>
            {app.attemptNo > 1 && (
              <span className="text-xs font-medium text-slate-500">{tx("Lần nộp thứ {{n}}", { n: app.attemptNo })}</span>
            )}
            {app.cvFileName && (
              <span className="inline-flex max-w-[220px] items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                <FileText className="h-3 w-3 shrink-0" />
                <span className="truncate">{app.cvFileName}</span>
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-100 pt-3 sm:border-0 sm:pt-0">
        <AppStatusBadge status={app.status} label={STATUS_CONFIG[app.status]?.label} />
        {/* Chỉ rút được khi nhà tuyển dụng chưa xem xét */}
        {app.status === 'PENDING' && onWithdraw && (
          <Button
            size="xs"
            variant="danger-outline"
            isLoading={isWithdrawing}
            onClick={(e) => {
              e.preventDefault(); // nút nằm trong <Link>, không điều hướng
              e.stopPropagation();
              onWithdraw(app);
            }}
          >
            <Undo2 className="h-3.5 w-3.5" /> {tx("Rút đơn")}
          </Button>
        )}
        <ArrowUpRight className="h-4 w-4 text-slate-300 transition-colors group-hover:text-brand-600" />
      </div>
      </div>
      {app.statusNote && (
        <div className="flex gap-2 rounded-xl border border-brand-100 bg-brand-50/60 px-3 py-2.5 text-[13px] text-slate-700">
          <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
          <div className="min-w-0">
            <span className="font-semibold text-slate-800">{tx("Lời nhắn từ nhà tuyển dụng:")}</span>{" "}
            <span className="whitespace-pre-wrap break-words">{app.statusNote}</span>
          </div>
        </div>
      )}
    </Link>
    {app.interview && (
      <div className="px-4 pb-4 sm:px-5 sm:pb-5"><InterviewReply application={app} onUpdated={onUpdated} /></div>
    )}
    </div>
  );
};

// ─── Main Page ─────────────────────────────────────────────────────────────────

const MyApplicationsPage = () => {
  const user = authService.getCurrentUser();
  const userId = user?.id || user?.userId;

  const [applications, setApplications] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  // Backend không lọc đơn theo trạng thái, nên tải TOÀN BỘ đơn của ứng viên (ít đơn, mỗi lượt 100)
  // rồi thống kê / lọc / tìm / phân trang ở client — nếu không, các con số chỉ đúng cho trang đang xem.
  const [currentPage, setCurrentPage] = useState(1); // bắt đầu từ 1 (Pagination)
  const PAGE_SIZE = 8;

  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const fetchApplications = useCallback(async () => {
    if (!userId) { setIsLoading(false); return; }
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchAllPages(
        async (page, size) => (await candidateService.getMyApplications(userId, page, size))?.data,
        { size: 100 },
      );
      setApplications(data);
    } catch (err) {
      setError(tx("Không thể tải dữ liệu. Vui lòng thử lại."));
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => { fetchApplications(); }, [fetchApplications]);

  // Trang Lịch mở trang này kèm ?application=<id>: nhảy tới trang có đơn đó, cuộn tới và viền nổi (một lần)
  const [searchParams] = useSearchParams();
  const focusId = Number(searchParams.get('application')) || null;
  const focusDone = useRef(false);
  useEffect(() => {
    if (!focusId || focusDone.current || isLoading) return;
    const index = applications.findIndex((a) => a.id === focusId);
    if (index < 0) return;
    const targetPage = Math.floor(index / PAGE_SIZE) + 1;
    if (targetPage !== currentPage) {
      setCurrentPage(targetPage); // chạy lại effect sau khi trang đó đã hiện
      return;
    }
    focusDone.current = true;
    document.getElementById(`application-${focusId}`)?.scrollIntoView({ block: 'start' });
  }, [focusId, applications, isLoading, currentPage]);

  const [withdrawingId, setWithdrawingId] = useState(null);
  const handleWithdraw = async (app) => {
    if (!(await confirmDialog({ title: tx("Rút hồ sơ"), message: tx("Rút hồ sơ ứng tuyển vị trí \"{{v0}}\"? Bạn có thể nộp lại sau nếu tin còn mở.", { v0: app.jobTitle || tx("này") }), confirmText: tx("Rút hồ sơ"), danger: true }))) return;
    setWithdrawingId(app.id);
    try {
      await applicationService.withdrawApplication(app.id);
      toast.success(tx("Đã rút hồ sơ ứng tuyển"));
      fetchApplications();
    } catch (err) {
      toast.error(err.response?.data?.message || tx("Không thể rút hồ sơ, vui lòng thử lại."));
    } finally {
      setWithdrawingId(null);
    }
  };

  const filteredData = useMemo(() => {
    let result = applications;
    if (statusFilter !== 'ALL') result = result.filter(a => a.status === statusFilter);
    if (searchText.trim()) {
      const term = searchText.trim().toLowerCase();
      result = result.filter(a =>
        a.jobTitle?.toLowerCase().includes(term) ||
        a.companyName?.toLowerCase().includes(term)
      );
    }
    return result;
  }, [searchText, statusFilter, applications]);

  // Đổi bộ lọc / từ khoá thì về trang 1
  useEffect(() => { setCurrentPage(1); }, [searchText, statusFilter]);

  const totalPages = Math.ceil(filteredData.length / PAGE_SIZE);
  // Rút đơn làm danh sách ngắn lại: giữ trang hiện tại trong khoảng hợp lệ
  const safePage = Math.min(currentPage, Math.max(totalPages, 1));
  const pageData = filteredData.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  if (!userId && !isLoading) {
    return (
      <div className="page-container py-10">
        <Card>
          <EmptyState
            icon={Briefcase}
            title={tx("Bạn chưa đăng nhập")}
            description={tx("Vui lòng đăng nhập để theo dõi hành trình ứng tuyển.")}
            action={<Link to="/auth/login" className={buttonClasses()}>{tx("Đăng nhập")}</Link>}
          />
        </Card>
      </div>
    );
  }

  const isFiltered = statusFilter !== 'ALL' || searchText.trim() !== '';
  const tabItems = [
    { value: 'ALL', label: tx("Tất cả") },
    ...Object.entries(STATUS_CONFIG).map(([key, val]) => ({ value: key, label: val.label })),
  ];

  return (
    <div className="page-container py-8">
    <div className="space-y-5">
      <PageHeader
        overlap
        title={tx("Lịch sử ứng tuyển")}
        description={tx("Theo dõi tiến trình và trạng thái các đơn ứng tuyển của bạn.")}
        count={isLoading ? null : applications.length}
      />

      {!isLoading && applications.length > 0 && <StatsBar applications={applications} />}

      <Card className="flex flex-col gap-3 p-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="overflow-x-auto">
          <Tabs variant="pills" items={tabItems} value={statusFilter} onChange={setStatusFilter} className="flex-nowrap" />
        </div>
        <div className="relative lg:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder={tx("Tìm công ty, vị trí...")}
            value={searchText}
            onChange={e => setSearchText(e.target.value)}
            className="field-input h-9 pl-9"
          />
        </div>
      </Card>

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <span className="flex items-center gap-2"><AlertCircle className="h-4 w-4" /> {error}</span>
          <Button size="xs" variant="danger-outline" onClick={fetchApplications}>{tx("Thử lại")}</Button>
        </div>
      )}

      {!isLoading && isFiltered && filteredData.length > 0 && (
        <p className="text-sm text-slate-600" role="status">{filteredData.length} {tx("kết quả")}</p>
      )}

      <div className="flex flex-col gap-3">
        {isLoading
          ? [1, 2, 3, 4].map(i => (
              <div key={i} className="card flex items-center gap-4 p-5">
                <Skeleton className="h-12 w-12 rounded-xl" />
                <div className="flex-1 space-y-2"><Skeleton className="h-4 w-2/5" /><Skeleton className="h-3 w-1/4" /></div>
                <Skeleton className="h-6 w-24 rounded-full" />
              </div>
            ))
          : pageData.length > 0
            ? pageData.map(app => (
                <ApplicationCard
                  key={app.id}
                  app={app}
                  focused={app.id === focusId}
                  onWithdraw={handleWithdraw}
                  isWithdrawing={withdrawingId === app.id}
                  onUpdated={(updated) => setApplications((list) => list.map((a) => (a.id === updated.id ? { ...a, ...updated } : a)))}
                />
              ))
            : (
              <div className="card border-dashed">
                <EmptyState
                  icon={Inbox}
                  title={isFiltered ? tx("Không tìm thấy kết quả") : tx("Chưa có đơn ứng tuyển")}
                  description={isFiltered
                    ? tx("Thử thay đổi bộ lọc hoặc từ khóa tìm kiếm để xem thêm kết quả.")
                    : tx("Hãy khám phá các cơ hội việc làm và nộp đơn ứng tuyển ngay hôm nay!")}
                  action={!isFiltered && <Link to="/jobs" className={buttonClasses()}>{tx("Tìm việc làm")}</Link>}
                />
              </div>
            )}
      </div>

      {!isLoading && totalPages > 1 && (
        <Pagination
          currentPage={safePage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
        />
      )}
    </div>
    </div>
  );
};

export default MyApplicationsPage;
