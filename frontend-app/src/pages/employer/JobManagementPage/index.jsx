import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import employerService from '../../../features/employer/employerService';
import authService from '../../../features/auth/authService';
import Button from '../../../components/common/Button';
import Badge from '../../../components/common/Badge';
import PageHeader from '../../../components/common/PageHeader';
import Modal from '../../../components/common/Modal';
import EmptyState from '../../../components/common/EmptyState';
import Pagination from '../../../components/common/Pagination';
import PlanQuotaHint from '../../../components/shared/PlanQuotaHint';
import { notifyPlanChanged } from '@/features/subscription/planMeta';
import { Plus, AlertTriangle, Building2, RotateCw } from 'lucide-react';
import { parseServerDate, isPast } from '@/utils/serverDate';
import { tx } from "@/i18n";
import { workTypeLabel } from "@/components/shared/jobLabels";
import { confirmDialog } from '@/components/common/ConfirmDialog';
import { formatDate } from '@/utils/formatDate';

const PAGE_SIZE = 20;

export default function JobManagementPage() {
  const navigate = useNavigate();
  
  const currentUser = authService.getCurrentUser();
  const userId = currentUser?.userId || currentUser?.id; 
  
  const [companyId, setCompanyId] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  // 'noCompany': tài khoản chưa có hồ sơ công ty; 'error': không tải được dữ liệu
  const [loadState, setLoadState] = useState(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  const [toastMessage, setToastMessage] = useState('');
  // Hộp thoại chọn hạn nộp: { job, date: "YYYY-MM-DD", mode: 'extend' | 'reopen' } khi đang mở
  const [extending, setExtending] = useState(null);
  const [isExtending, setIsExtending] = useState(false);

  // Bước 1: lấy công ty của tài khoản đang đăng nhập
  useEffect(() => {
    if (!userId) {
      setLoading(false);
      navigate('/auth/login');
      return;
    }
    const fetchCompanyId = async () => {
      setLoading(true);
      setLoadState(null);
      try {
        const profileResult = await employerService.getCompanyProfile(userId);
        const realCompanyId = profileResult.data?.id;
        if (realCompanyId) {
          setCompanyId(realCompanyId);
        } else {
          setLoadState('noCompany');
          setLoading(false);
        }
      } catch (error) {
        setLoadState(error.response?.status === 404 ? 'noCompany' : 'error');
        setLoading(false);
      }
    };
    fetchCompanyId();
  }, [userId, navigate, reloadKey]);

  // Bước 2: có công ty thì tải tin theo trang
  useEffect(() => {
    if (!companyId) return;
    loadJobs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyId, page]);

  const loadJobs = async () => {
    try {
      setLoading(true);
      setLoadState(null);
      const result = await employerService.getMyJobs(companyId, page - 1, PAGE_SIZE);
      setJobs(result.data?.content || []);
      setTotalPages(result.data?.totalPages || 0);
      notifyPlanChanged();
    } catch {
      setJobs([]);
      setLoadState('error');
    } finally {
      setLoading(false);
    }
  };

  const retry = () => (companyId ? loadJobs() : setReloadKey((k) => k + 1));

  // Hàm hiển thị thông báo Toast nhanh
  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3000);
  };

  // Đóng tin tuyển dụng (trước đây gọi nhầm API cập nhật trạng thái ĐƠN ứng tuyển → lỗi 500)
  const handleStatusChange = async (jobId, newStatus) => {
    if (!companyId || newStatus !== 'CLOSED') return;
    if (!(await confirmDialog({ title: tx("Đóng tin"), message: tx("Đóng tin này? Ứng viên sẽ không thể nộp hồ sơ nữa."), confirmText: tx("Đóng tin"), danger: true }))) return;
    try {
      await employerService.closeJob(companyId, jobId);
      showToast(tx("Đã đóng tin tuyển dụng."));
      loadJobs();
    } catch (error) {
      showToast(error.response?.data?.message || tx("Có lỗi xảy ra khi đóng tin."));
    }
  };

  // Tin đã duyệt nhưng quá hạn nộp: không còn hiện ở trang tìm việc
  const isExpired = (job) => job.status === 'ACTIVE' && isPast(job.expiresAt);

  const toDateInput = (d) => {
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };

  const openExtend = (job, mode = 'extend') => {
    // Gợi ý: thêm 30 ngày tính từ hạn cũ (hoặc từ hôm nay nếu đã hết hạn / mở lại tin đã đóng)
    const base = mode === 'extend' && job.expiresAt && !isPast(job.expiresAt) ? parseServerDate(job.expiresAt) : new Date();
    base.setDate(base.getDate() + 30);
    setExtending({ job, date: toDateInput(base), mode });
  };

  const isReopen = extending?.mode === 'reopen';

  const handleExtend = async () => {
    if (!extending?.date) return;
    setIsExtending(true);
    try {
      // Hạn nộp tính tới cuối ngày đã chọn
      const expiresAt = `${extending.date}T23:59:00`;
      if (isReopen) {
        const res = await employerService.reopenJob(companyId, extending.job.id, expiresAt);
        // Backend báo tin hiện ngay hay phải chờ duyệt (tin chưa từng được duyệt)
        showToast(res?.message || tx("Đã mở lại tin tuyển dụng."));
      } else {
        await employerService.extendJobDeadline(companyId, extending.job.id, expiresAt);
        showToast(tx("Đã gia hạn tin tuyển dụng."));
      }
      setExtending(null);
      loadJobs();
    } catch (error) {
      showToast(error.response?.data?.message
        || (isReopen ? tx("Không mở lại được tin tuyển dụng.") : tx("Không gia hạn được tin tuyển dụng.")));
    } finally {
      setIsExtending(false);
    }
  };

  const renderStatusBadge = (job) => {
    if (isExpired(job)) return <Badge variant="neutral">{tx("Hết hạn nộp")}</Badge>;
    switch (job.status) {
      case 'ACTIVE': return <Badge variant="success">{tx("Đang hiển thị")}</Badge>;
      case 'PENDING': return <Badge variant="warning">{tx("Chờ duyệt")}</Badge>;
      case 'CLOSED': return <Badge variant="neutral">{tx("Đã đóng")}</Badge>;
      case 'REJECTED': return <Badge variant="danger">{tx("Bị từ chối")}</Badge>;
      default: return <Badge variant="primary">{job.status}</Badge>;
    }
  };

  const formatWorkType = workTypeLabel;

  return (
    <div className="relative">
      
      {/* Thông báo nổi */}
      {toastMessage && (
        <div className="theme-light fixed top-20 right-5 bg-slate-900/95 backdrop-blur-sm text-white px-5 py-3 rounded-xl shadow-pop text-sm font-medium z-50 transition-all border border-slate-800 animate-fade-in flex items-center gap-2">
          <svg className="w-4 h-4 text-brand-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          {toastMessage}
        </div>
      )}

      <div>
        
        <PageHeader
          className="mb-6"
          title={tx("Tin tuyển dụng")}
          description={tx("Theo dõi trạng thái hiển thị và hồ sơ ứng tuyển của các vị trí.")}
          actions={
            <div className="flex flex-col items-end gap-1.5">
              <Button onClick={() => navigate('/employer/jobs/create')}>
                <Plus className="h-4 w-4" /> {tx("Đăng tin mới")}
              </Button>
              <PlanQuotaHint feature="OPEN_JOB_LIMIT" />
            </div>
          }
        />

        {loading ? (
          /* Khung xương trong lúc tải */
          <div className="overflow-x-auto rounded-xl border border-slate-100 shadow-sm animate-pulse">
            <table className="w-full text-left border-collapse text-sm">
              <thead className="bg-slate-50/70">
                <tr>
                  <th className="p-4 bg-slate-100/60 w-2/5 h-12"></th>
                  <th className="p-4 bg-slate-100/60 h-12 w-24"></th>
                  <th className="p-4 bg-slate-100/60 h-12 w-32"></th>
                  <th className="p-4 bg-slate-100/60 h-12 w-24 text-center"></th>
                  <th className="p-4 bg-slate-100/60 h-12 w-36"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[1, 2, 3].map((n) => (
                  <tr key={n}>
                    <td className="p-5 space-y-2.5">
                      <div className="h-4 bg-slate-100 rounded w-3/4"></div>
                      <div className="h-3 bg-slate-100 rounded w-1/2"></div>
                    </td>
                    <td className="p-5"><div className="h-6 bg-slate-100 rounded-full w-20"></div></td>
                    <td className="p-5"><div className="h-4 bg-slate-100 rounded w-24"></div></td>
                    <td className="p-5"><div className="h-8 w-8 bg-slate-100 rounded-full mx-auto"></div></td>
                    <td className="p-5"><div className="h-4 bg-slate-100 rounded w-16 ml-auto"></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : loadState === 'error' ? (
          <div className="card">
            <EmptyState
              icon={AlertTriangle}
              tone="danger"
              title={tx("Không tải được danh sách tin tuyển dụng")}
              description={tx("Kết nối tới máy chủ bị gián đoạn. Vui lòng thử lại.")}
              action={<Button variant="outline" onClick={retry}><RotateCw className="h-4 w-4" />{tx("Thử lại")}</Button>}
            />
          </div>
        ) : loadState === 'noCompany' ? (
          <div className="card border-dashed">
            <EmptyState
              icon={Building2}
              title={tx("Chưa có hồ sơ doanh nghiệp")}
              description={tx("Tạo hồ sơ công ty và chờ quản trị viên duyệt để bắt đầu đăng tin tuyển dụng.")}
              action={<Button onClick={() => navigate('/employer/profile')}>{tx("Tạo hồ sơ công ty")}</Button>}
            />
          </div>
        ) : jobs.length === 0 ? (
          <div className="card border-dashed">
            <EmptyState
              title={tx("Doanh nghiệp của bạn chưa đăng tin tuyển dụng nào.")}
              action={<Button onClick={() => navigate('/employer/jobs/create')}><Plus className="h-4 w-4" />{tx("Tạo bài đăng đầu tiên")}</Button>}
            />
          </div>
        ) : (
          /* Bảng tin tuyển dụng */
          <div className="card overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50/70 border-b border-slate-100">
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 w-2/5 min-w-[220px]">{tx("Vị trí tuyển dụng")}</th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 w-28">{tx("Trạng thái")}</th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 w-32">{tx("Hạn nộp hồ sơ")}</th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 text-center w-28">{tx("Hồ sơ đã nhận")}</th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 text-right w-48">{tx("Thao tác")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {jobs.map((job) => (
                  <tr key={job.id} className="hover:bg-slate-50/60 transition-colors group">
                    <td className="p-4 lg:p-5">
                      <div className="font-semibold text-slate-900 text-base group-hover:text-brand-600 transition-colors">{job.title}</div>
                      <div className="text-xs text-slate-400 mt-1.5 flex items-center gap-2 font-medium">
                        <span className="flex items-center gap-1">
                          <svg className="w-3.5 h-3.5 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                          </svg>
                          {job.location}
                        </span>
                        <span aria-hidden="true" className="text-slate-400">•</span>
                        <span>{formatWorkType(job.workType)}</span>
                      </div>
                    </td>
                    <td className="p-4 align-middle">
                      {renderStatusBadge(job)}
                      {isExpired(job) && (
                        <p className="text-xs text-slate-400 mt-1.5 max-w-[220px]">{tx("Không còn hiện ở trang tìm việc.")}</p>
                      )}
                      {job.status === 'REJECTED' && job.rejectionReason && (
                        <p className="text-xs text-rose-600 mt-1.5 max-w-[220px] whitespace-pre-wrap">
                          {tx("Lý do: {{reason}}", { reason: job.rejectionReason })}
                          <span className="block text-slate-400 mt-0.5">
                            {tx("Sửa tin để gửi duyệt lại.")}
                          </span>
                        </p>
                      )}
                    </td>
                    <td className="p-4 text-slate-500 font-medium">
                      {formatDate(job.expiresAt, tx("Không giới hạn"))}
                    </td>
                    <td className="p-4 text-center">
                      <Link 
                        to={`/employer/applications?jobId=${job.id}`} 
                        className="inline-flex items-center justify-center min-w-[32px] h-8 px-2 rounded-full bg-brand-50 text-brand-600 font-bold hover:bg-brand-100 hover:text-brand-700 transition-colors text-xs border border-brand-100/50"
                      >
                        {job.applicationCount || 0}
                      </Link>
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex justify-end items-center gap-4 whitespace-nowrap">
                        {/* Tin đã đóng không sửa được (backend trả 409) */}
                        {job.status !== 'CLOSED' && (
                          <Link
                            to={`/employer/jobs/edit/${job.id}`}
                            className="text-slate-600 hover:text-brand-600 font-semibold text-xs transition-colors"
                          >
                            {tx("Chỉnh sửa")}
                          </Link>
                        )}

                        {/* Gia hạn chỉ đổi hạn nộp, không phải gửi admin duyệt lại như khi sửa tin */}
                        {job.status === 'ACTIVE' && (
                          <button
                            onClick={() => openExtend(job)}
                            className={`font-semibold text-xs transition-colors ${isExpired(job) ? 'text-brand-600 hover:text-brand-700' : 'text-slate-600 hover:text-brand-600'}`}
                          >
                            {tx("Gia hạn")}
                          </button>
                        )}
                        
                        {/* Tin đã đóng: mở lại với hạn nộp mới (tính vào số tin đang mở của gói) */}
                        {job.status === 'CLOSED' && (
                          <button
                            onClick={() => openExtend(job, 'reopen')}
                            className="font-semibold text-xs text-brand-600 transition-colors hover:text-brand-700"
                          >
                            {tx("Mở lại")}
                          </button>
                        )}

                        {/* Chỉ tin đang hiển thị mới đóng được */}
                        {job.status === 'ACTIVE' && (
                          <button 
                            onClick={() => handleStatusChange(job.id, 'CLOSED')}
                            className="text-slate-400 hover:text-red-600 font-semibold text-xs transition-colors"
                          >
                            {tx("Đóng tin")}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!loading && !loadState && totalPages > 1 && (
          <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
        )}
      </div>
      <Modal
        isOpen={!!extending}
        onClose={() => !isExtending && setExtending(null)}
        title={isReopen ? tx("Mở lại tin tuyển dụng") : tx("Gia hạn nộp hồ sơ")}
        description={extending?.job?.title}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setExtending(null)} disabled={isExtending}>{tx("Huỷ")}</Button>
            <Button onClick={handleExtend} isLoading={isExtending} disabled={!extending?.date}>
              {isReopen ? tx("Mở lại") : tx("Gia hạn")}
            </Button>
          </div>
        }
      >
        <div className="px-5 py-4">
        <label htmlFor="extend-date" className="mb-1 block text-sm font-medium text-slate-700">{tx("Hạn nộp mới")}</label>
        <input
          id="extend-date"
          type="date"
          value={extending?.date || ''}
          min={toDateInput(new Date())}
          onChange={(e) => setExtending((prev) => ({ ...prev, date: e.target.value }))}
          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
        />
        <p className="mt-2 text-xs text-slate-500">
          {isReopen
            ? tx("Tin đã từng được duyệt sẽ hiển thị lại ngay; tin chưa từng được duyệt sẽ chờ admin duyệt. Tin mở lại tính vào số tin đang mở của gói. Tối đa 365 ngày kể từ hôm nay.")
            : tx("Tin giữ nguyên nội dung và tiếp tục hiển thị ngay, không cần admin duyệt lại. Tối đa 365 ngày kể từ hôm nay.")}
        </p>
        </div>
      </Modal>
    </div>
  );
}