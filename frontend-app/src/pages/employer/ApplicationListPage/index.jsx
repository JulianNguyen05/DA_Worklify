import { usePlan, hasFeature } from '@/features/subscription/planMeta';
import { showUpgradePrompt } from '@/features/subscription/upgradePrompt';
import React, { useRef, useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import employerService from '../../../features/employer/employerService';
import authService from '../../../features/auth/authService';
import matchingService, { getMatchingErrorMessage } from '../../../features/matching/matchingService';
import Button from '../../../components/common/Button';
import Toast from '../../../components/common/Toast';
import PageHeader from '../../../components/common/PageHeader';
import Card from '../../../components/common/Card';
import EmptyState from '../../../components/common/EmptyState';
import Pagination from '../../../components/common/Pagination';
import Avatar from '../../../components/common/Avatar';
import { Skeleton } from '../../../components/common/Spinner';
import { AppStatusBadge } from '../../../components/shared/StatusBadges';
import { MatchScoreBadge, MatchScoreCard } from '../../../components/shared/MatchScore';
import { Briefcase, Users, FileText, CheckCircle, XCircle, Clock, Eye, Sparkles, Lock, LayoutList, Columns3 } from 'lucide-react';
import { InterviewStatusBadge } from '@/components/shared/InterviewCard';
import { APPLICATION_STATUS_LABEL, STATUS_ACTIONS, getNextStatuses } from '../../../components/shared/applicationFlow';
import { tx } from "@/i18n";
import { confirmDialog } from '@/components/common/ConfirmDialog';
import { formatDate } from '@/utils/formatDate';
import Tabs from '@/components/common/Tabs';
import InterviewFormModal from '@/components/shared/InterviewFormModal';
import ApplicationBoard from './ApplicationBoard';

// Số hồ sơ mỗi trang; danh sách tin lấy tối đa 100 (size lớn nhất backend nhận)
const APP_PAGE_SIZE = 20;
const JOB_LIST_SIZE = 100;
// Bảng theo bước cần thấy mọi hồ sơ cùng lúc: lấy số lớn nhất backend nhận mỗi trang
const BOARD_PAGE_SIZE = 100;

const VIEW_KEY = 'worklify.applications.view';
const VIEW_TABS = [
  { value: 'list', label: tx("Danh sách"), icon: LayoutList },
  { value: 'board', label: tx("Bảng"), icon: Columns3 },
];

/** Khớp MatchingServiceImpl.MAX_APPLICATIONS: AI chỉ chấm các đơn mới nhất của tin. */
const MAX_AI_RANKED = 200;

export default function ApplicationListPage() {
  const navigate = useNavigate();
  // Link "Xem hồ sơ" ở trang quản lý tin gửi kèm ?jobId=
  const [searchParams] = useSearchParams();
  const requestedJobId = searchParams.get('jobId');
  const [companyId, setCompanyId] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [activeJobId, setActiveJobId] = useState(null);
  
  const [applications, setApplications] = useState([]);
  const [view, setView] = useState(() => (localStorage.getItem(VIEW_KEY) === 'board' ? 'board' : 'list'));
  const pageSize = view === 'board' ? BOARD_PAGE_SIZE : APP_PAGE_SIZE;
  const [appPage, setAppPage] = useState(1); // bắt đầu từ 1 (Pagination), API bắt đầu từ 0
  const [appTotal, setAppTotal] = useState({ elements: 0, pages: 0 });
  const [isLoadingJobs, setIsLoadingJobs] = useState(true);
  const [isLoadingApps, setIsLoadingApps] = useState(false);
  const [statusMsg, setStatusMsg] = useState({ type: null, message: '' });

  // AI matching: applicationId -> { match, note }; null = chưa chấm cho tin đang chọn
  const [matchByAppId, setMatchByAppId] = useState(null);
  const [isRanking, setIsRanking] = useState(false);
  const { plan } = usePlan();
  const canRank = hasFeature(plan, 'AI_RANKING');
  const [expandedAppId, setExpandedAppId] = useState(null);

  // 1. LẤY THÔNG TIN CÔNG TY VÀ DANH SÁCH CÔNG VIỆC LÀM TABS
  useEffect(() => {
    const fetchInitialData = async () => {
      const user = authService.getCurrentUser();
      if (!user?.userId) {
        navigate('/auth/login');
        return;
      }

      try {
        setIsLoadingJobs(true);
        const profileRes = await employerService.getCompanyProfile(user.userId);
        const compId = profileRes.data?.id;
        
        if (!compId) {
          setStatusMsg({ type: 'error', message: tx("Bạn chưa tạo hồ sơ doanh nghiệp!") });
          return;
        }
        setCompanyId(compId);

        const jobsRes = await employerService.getMyJobs(compId, 0, JOB_LIST_SIZE);
        let jobsData = jobsRes.data?.content || jobsRes.data || [];

        // Ưu tiên tin được chỉ định trên URL; tin đó nằm ngoài 100 tin đầu thì tải riêng và đưa lên đầu
        // Không chỉ định thì mở tin mới nhất đã có người nộp, tránh mở ra một bảng trống
        let initialJob = jobsData.find((j) => j.applicationCount > 0) || jobsData[0];
        if (requestedJobId) {
          const found = jobsData.find((j) => String(j.id) === String(requestedJobId));
          if (found) {
            initialJob = found;
          } else {
            try {
              const jobRes = await employerService.getJobDetail(requestedJobId);
              const job = jobRes?.data;
              if (job?.id && (job.companyId == null || String(job.companyId) === String(compId))) {
                jobsData = [job, ...jobsData];
                initialJob = job;
              }
            } catch {
              // Tin không tồn tại / không truy cập được: giữ tin đầu danh sách
            }
          }
        }
        setJobs(jobsData);

        if (initialJob) {
          setActiveJobId(initialJob.id);
        }
      } catch (error) {
        setStatusMsg({ type: 'error', message: tx("Không thể tải danh sách công việc.") });
      } finally {
        setIsLoadingJobs(false);
      }
    };

    fetchInitialData();
  }, [navigate, requestedJobId]);

  // 2. KHI CHUYỂN TAB (về trang 1) HOẶC ĐỔI TRANG, TẢI DANH SÁCH ỨNG VIÊN
  const selectJob = (jobId) => {
    if (jobId === activeJobId) return;
    setAppPage(1);
    setActiveJobId(jobId);
  };

  const changeView = (next) => {
    localStorage.setItem(VIEW_KEY, next);
    setAppPage(1);
    setView(next);
  };

  // Tin đang mở có thể nằm ngoài khung cuộn ngang của hàng chọn tin
  const activeJobButton = useRef(null);
  useEffect(() => {
    activeJobButton.current?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
  }, [activeJobId, isLoadingJobs]);

  // Điểm chấm cho cả tin nên giữ lại khi đổi trang hoặc đổi kiểu xem, chỉ bỏ khi sang tin khác
  useEffect(() => { setMatchByAppId(null); }, [activeJobId]);

  useEffect(() => {
    if (!activeJobId) return undefined;
    setExpandedAppId(null);
    let cancelled = false;

    const fetchApplications = async () => {
      setIsLoadingApps(true);
      try {
        const res = await employerService.getApplicationsForJob(activeJobId, appPage - 1, pageSize);
        if (cancelled) return;
        const page = res.data;
        const appList = page?.content || (Array.isArray(page) ? page : []);
        setApplications(appList);
        setAppTotal({
          elements: page?.totalElements ?? appList.length,
          pages: page?.totalPages ?? 1,
        });
      } catch (error) {
        if (cancelled) return;
        // Không để lại hồ sơ của tin trước dưới tên tin đang chọn
        setApplications([]);
        setAppTotal({ elements: 0, pages: 0 });
        setStatusMsg({ type: 'error', message: tx("Lỗi tải danh sách hồ sơ ứng tuyển!") });
      } finally {
        if (!cancelled) setIsLoadingApps(false);
      }
    };

    fetchApplications();
    return () => { cancelled = true; };
  }, [activeJobId, appPage, pageSize]);

  // 3. CẬP NHẬT TRẠNG THÁI HỒ SƠ
  const [updatingId, setUpdatingId] = useState(null);
  const [interviewApp, setInterviewApp] = useState(null); // đơn đang mở form đặt lịch phỏng vấn
  const mergeApplication = (updated) => setApplications((prev) => prev.map((app) => (app.id === updated.id ? { ...app, ...updated } : app)));

  const handleUpdateStatus = async (appId, newStatus, { confirmAccept = false } = {}) => {
    if (updatingId) return; // đang đổi trạng thái một đơn: chặn bấm lặp
    if (newStatus === 'INTERVIEW_SCHEDULED') { // mời phỏng vấn = đặt lịch
      setInterviewApp(applications.find((app) => app.id === appId));
      return;
    }
    if (newStatus === 'REJECTED' && !(await confirmDialog({ title: tx("Loại hồ sơ"), message: tx("Loại hồ sơ này? Thao tác không thể hoàn tác."), confirmText: tx("Loại"), danger: true }))) return;
    // Thả nhầm ô là chuyện dễ xảy ra, mà kết quả thì không đổi lại được
    if (newStatus === 'ACCEPTED' && confirmAccept && !(await confirmDialog({ title: tx("Nhận ứng viên"), message: tx("Nhận ứng viên này? Ứng viên sẽ nhận email báo trúng tuyển và kết quả không đổi lại được."), confirmText: tx("Nhận") }))) return;
    setUpdatingId(`${appId}:${newStatus}`);
    try {
      const res = await employerService.updateApplicationStatus(companyId, appId, newStatus);
      setStatusMsg({ type: 'success', message: tx("Đã chuyển hồ sơ sang: {{v0}}. Ứng viên sẽ nhận email thông báo.", { v0: APPLICATION_STATUS_LABEL[newStatus] }) });
      // Backend trả đơn đã cập nhật (gồm nextStatuses mới)
      mergeApplication({ id: appId, ...(res?.data || { status: newStatus, nextStatuses: undefined }) });
    } catch (error) {
      setStatusMsg({ type: 'error', message: error.response?.data?.message || tx("Thao tác cập nhật thất bại!") });
    } finally {
      setUpdatingId(null);
    }
  };

  // 4. CHẤM ĐIỂM AI CHO TOÀN BỘ HỒ SƠ CỦA TIN ĐANG CHỌN
  // Tin đang chọn lúc kết quả về: AI chấm lâu, NTD có thể đã chuyển sang tin khác
  const activeJobRef = useRef(null);
  activeJobRef.current = activeJobId;
  const handleRankWithAi = async () => {
    if (plan && !canRank) {
      showUpgradePrompt(tx("AI xếp hạng hồ sơ dành cho gói Pro trở lên."));
      return;
    }
    setIsRanking(true);
    try {
      const res = await matchingService.rankApplicationsForJob(activeJobId);
      if (activeJobRef.current !== activeJobId) return;
      const map = {};
      (res.data || []).forEach((row) => {
        map[row.applicationId] = { match: row.match, note: row.note, source: row.source };
      });
      setMatchByAppId(map);
      setStatusMsg(appTotal.elements > MAX_AI_RANKED
        ? { type: 'warning', message: tx("AI chỉ chấm {{max}} hồ sơ mới nhất trong {{total}} hồ sơ của tin này.", { max: MAX_AI_RANKED, total: appTotal.elements }) }
        : { type: 'success', message: tx("Đã chấm điểm và sắp xếp hồ sơ theo mức độ phù hợp.") });
    } catch (error) {
      setStatusMsg({ type: 'error', message: getMatchingErrorMessage(error) });
    } finally {
      setIsRanking(false);
    }
  };

  // Đã chấm thì sắp xếp điểm cao trước, hồ sơ chưa chấm được xuống cuối
  const displayedApplications = useMemo(() => {
    if (!matchByAppId) return applications;
    const scoreOf = (app) => matchByAppId[app.id]?.match?.score ?? -1;
    return [...applications].sort((a, b) => scoreOf(b) - scoreOf(a));
  }, [applications, matchByAppId]);

  const STATUS_LABEL = APPLICATION_STATUS_LABEL;
  const getStatusBadge = (status) => (
    <AppStatusBadge status={STATUS_LABEL[status] ? status : 'PENDING'} label={STATUS_LABEL[status] || tx("Chờ duyệt")} />
  );

  // Các phần dùng chung cho dòng của bảng (màn hình rộng) và thẻ (điện thoại)
  const renderCandidate = (app) => (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar name={app.candidateName || '?'} size="sm" />
      <div className="min-w-0">
        <div className="truncate font-semibold text-slate-900">
          {app.candidateName || tx("Ứng viên ID: {{v0}}", { v0: app.candidateId })}
        </div>
        {app.cvFileName && (
          <div className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
            <FileText className="h-3 w-3 shrink-0" /> <span className="truncate">{app.cvFileName}</span>
          </div>
        )}
      </div>
    </div>
  );
  const renderStatus = (app) => (
    <>
      {getStatusBadge(app.status)}
      {app.status === 'INTERVIEW_SCHEDULED' && app.interview && (
        <div className="mt-1 whitespace-nowrap"><InterviewStatusBadge interview={app.interview} compact /></div>
      )}
    </>
  );
  const renderScore = (app) => {
    const aiResult = matchByAppId?.[app.id];
    const isExpanded = expandedAppId === app.id;
    if (aiResult?.match) {
      return (
        <div className="inline-flex flex-col items-center gap-0.5">
          <MatchScoreBadge
            score={aiResult.match.score}
            onClick={() => setExpandedAppId(isExpanded ? null : app.id)}
            title={isExpanded ? tx("Ẩn chi tiết") : tx("Xem chi tiết điểm")}
          />
          {aiResult.source === 'ONLINE_PROFILE' && (
            <span className="text-[11px] text-slate-500" title={tx("CV đã nộp là file tải lên nên AI chấm theo hồ sơ online của ứng viên.")}>
              {tx("theo hồ sơ online")}
            </span>
          )}
        </div>
      );
    }
    if (aiResult?.note) return <span className="text-xs italic text-slate-400" title={aiResult.note}>{tx("Chưa chấm được")}</span>;
    return null;
  };
  const renderActions = (app) => (
    <>
      <Button variant="outline" size="xs" onClick={() => navigate(`/employer/applications/${app.id}`)}>
        <Eye className="h-3.5 w-3.5" /> {tx("Chi tiết")}
      </Button>
      {/* Chỉ hiện các bước hợp lệ theo quy trình (backend trả nextStatuses) */}
      {getNextStatuses(app).map((next) => (
        <Button
          key={next}
          variant={STATUS_ACTIONS[next].variant}
          size="xs"
          isLoading={updatingId === `${app.id}:${next}`}
          disabled={updatingId != null && updatingId.startsWith(`${app.id}:`)}
          onClick={() => handleUpdateStatus(app.id, next)}
        >
          {next === 'ACCEPTED' && <CheckCircle className="h-3.5 w-3.5" />}
          {next === 'REJECTED' && <XCircle className="h-3.5 w-3.5" />}
          {STATUS_ACTIONS[next].label}
        </Button>
      ))}
    </>
  );
  const renderScoreDetail = (app) => (
    <div className="max-w-xl rounded-xl border border-brand-100 bg-surface p-4 shadow-xs">
      <MatchScoreCard match={matchByAppId[app.id].match} compact />
    </div>
  );
  const isDetailOpen = (app) => expandedAppId === app.id && Boolean(matchByAppId?.[app.id]?.match);

  return (
    <div className="space-y-5">
      {interviewApp && companyId && (
        <InterviewFormModal
          companyId={companyId}
          application={interviewApp}
          onClose={() => setInterviewApp(null)}
          onSaved={(updated) => {
            mergeApplication(updated);
            setInterviewApp(null);
            setStatusMsg({ type: 'success', message: tx("Đã gửi lịch phỏng vấn. Ứng viên sẽ nhận thông báo và email.") });
          }}
        />
      )}
      {statusMsg.message && (
        <Toast type={statusMsg.type} message={statusMsg.message} onClose={() => setStatusMsg({ type: null, message: '' })} />
      )}

      <PageHeader
        icon={Users}
        title={tx("Hồ sơ ứng tuyển")}
        description={tx("Xem, xếp hạng bằng AI và xử lý hồ sơ ứng viên theo từng tin tuyển dụng.")}
      />

      {isLoadingJobs ? (
        <Card className="space-y-3 p-5">
          <Skeleton className="h-9 w-2/3" />
          <Skeleton className="h-40 w-full" />
        </Card>
      ) : jobs.length === 0 ? (
        <Card className="border-dashed">
          <EmptyState icon={Briefcase} title={tx("Bạn chưa đăng tin tuyển dụng nào.")} description={tx("Đăng tin để bắt đầu nhận hồ sơ ứng viên.")} />
        </Card>
      ) : (
        <>
          {/* Chọn tin tuyển dụng */}
          <div className="-mx-1 overflow-x-auto px-1 pb-1">
            <div className="inline-flex gap-1 rounded-lg bg-slate-100 p-1">
              {jobs.map(job => (
                <button
                  key={job.id}
                  ref={activeJobId === job.id ? activeJobButton : undefined}
                  type="button"
                  onClick={() => selectJob(job.id)}
                  className={`whitespace-nowrap rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors ${
                    activeJobId === job.id ? 'bg-surface text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {job.title}
                  {job.applicationCount != null && (
                    <span className={`ml-1.5 text-xs tabular-nums ${job.applicationCount ? 'text-brand-700' : 'text-slate-400'}`}>{job.applicationCount}</span>
                  )}
                </button>
              ))}
            </div>
          </div>

          <Card className="overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <h3 className="text-[15px] font-semibold text-slate-900">{tx("Danh sách hồ sơ")}</h3>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 tabular-nums">
                  {appTotal.elements} {tx("ứng viên")}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
              <Tabs variant="pills" items={VIEW_TABS} value={view} onChange={changeView} />
              <Button
                size="sm"
                onClick={handleRankWithAi}
                isLoading={isRanking}
                disabled={applications.length === 0 || isLoadingApps}
              >
                {!isRanking && <Sparkles className="h-4 w-4" />}
                {isRanking ? tx("AI đang chấm điểm...") : matchByAppId ? tx("Chấm lại") : tx("Xếp hạng bằng AI")}
                {plan && !canRank && <span className="inline-flex items-center gap-0.5 rounded bg-white/25 px-1.5 text-[10px] font-bold"><Lock className="h-2.5 w-2.5" aria-hidden />PRO</span>}
              </Button>
              </div>
            </div>

            {isLoadingApps ? (
              <div className="space-y-3 p-5">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
            ) : applications.length === 0 ? (
              <EmptyState icon={Clock} title={tx("Chưa có ứng viên nào nộp hồ sơ cho vị trí này.")} />
            ) : view === 'board' ? (
              <ApplicationBoard
                applications={displayedApplications}
                scoreOf={(app) => matchByAppId?.[app.id]?.match?.score}
                busyId={updatingId ? Number(updatingId.split(':')[0]) : null}
                onMove={(id, status) => handleUpdateStatus(id, status, { confirmAccept: true })}
              />
            ) : (
              <>
                <ul className="divide-y divide-slate-100 md:hidden">
                  {displayedApplications.map((app) => (
                    <li key={app.id} className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-3">
                        {renderCandidate(app)}
                        <div className="shrink-0 text-right">{renderStatus(app)}</div>
                      </div>
                      <div className="flex items-center justify-between gap-3 text-sm text-slate-500">
                        <span>{tx("Nộp {{date}}", { date: formatDate(app.appliedAt, "—") })}</span>
                        {renderScore(app)}
                      </div>
                      {isDetailOpen(app) && renderScoreDetail(app)}
                      <div className="flex flex-wrap gap-1.5">{renderActions(app)}</div>
                    </li>
                  ))}
                </ul>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        <th className="px-5 py-3">{tx("Ứng viên")}</th>
                        <th className="px-4 py-3">{tx("Ngày nộp")}</th>
                        <th className="whitespace-nowrap px-4 py-3 text-center">{tx("Phù hợp AI")}</th>
                        <th className="px-4 py-3 text-center">{tx("Trạng thái")}</th>
                        <th className="px-5 py-3 text-right">{tx("Hành động")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {displayedApplications.map((app) => (
                        <React.Fragment key={app.id}>
                          <tr className={`transition-colors hover:bg-slate-50/80 ${isDetailOpen(app) ? 'bg-brand-50/40' : ''}`}>
                            <td className="px-5 py-3.5">{renderCandidate(app)}</td>
                            <td className="whitespace-nowrap px-4 py-3.5 text-slate-500">{formatDate(app.appliedAt, tx("Vừa mới nộp"))}</td>
                            <td className="px-4 py-3.5 text-center">{renderScore(app) || <span className="text-slate-400">—</span>}</td>
                            <td className="px-4 py-3.5 text-center">{renderStatus(app)}</td>
                            <td className="px-5 py-3.5"><div className="flex justify-end gap-1.5">{renderActions(app)}</div></td>
                          </tr>
                          {isDetailOpen(app) && (
                            <tr className="bg-brand-50/40">
                              <td colSpan="5" className="px-5 pb-5 pt-1">{renderScoreDetail(app)}</td>
                            </tr>
                          )}
                        </React.Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
            {appTotal.pages > 1 && (
              <div className="border-t border-slate-100 px-5 pb-4">
                <Pagination
                  currentPage={appPage}
                  totalPages={appTotal.pages}
                  onPageChange={(p) => {
                    if (p >= 1 && p <= appTotal.pages && !isLoadingApps) setAppPage(p);
                  }}
                  className="mt-4"
                />
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
