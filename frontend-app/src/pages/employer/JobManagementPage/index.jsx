import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import employerService from '../../../features/employer/employerService';
import authService from '../../../features/auth/authService';
import Button from '../../../components/common/Button';
import Badge from '../../../components/common/Badge';
import PageHeader from '../../../components/common/PageHeader';
import Modal from '../../../components/common/Modal';
import PlanQuotaHint from '../../../components/shared/PlanQuotaHint';
import { notifyPlanChanged } from '@/features/subscription/planMeta';
import { Plus } from 'lucide-react';
import { tx, locale } from "@/i18n";

export default function JobManagementPage() {
  const navigate = useNavigate();
  
  const currentUser = authService.getCurrentUser();
  const userId = currentUser?.userId || currentUser?.id; 
  
  const [companyId, setCompanyId] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toastMessage, setToastMessage] = useState('');
  // Gia hạn tin: { job, date: "YYYY-MM-DD" } khi đang mở hộp thoại
  const [extending, setExtending] = useState(null);
  const [isExtending, setIsExtending] = useState(false);

  // LUỒNG 1: Lấy thông tin profile doanh nghiệp dựa trên userId tài khoản đang login
  useEffect(() => {
    if (!userId) {
      setLoading(false);
      navigate('/auth/login');
      return;
    }
    
    const fetchCompanyId = async () => {
      try {
        setLoading(true);
        const profileResult = await employerService.getCompanyProfile(userId);
        const realCompanyId = profileResult.data?.id; 

        if (realCompanyId) {
          setCompanyId(realCompanyId);
        } else {
          console.warn("Tài khoản này chưa được khởi tạo hồ sơ doanh nghiệp!");
          setLoading(false);
        }
      } catch (error) {
        console.error('Lỗi khi lấy thông tin doanh nghiệp:', error);
        setLoading(false);
      }
    };

    fetchCompanyId();
  }, [userId, navigate]);

  // LUỒNG 2: Khi đã lấy được companyId thực tế, tiến hành nạp danh sách tin tuyển dụng
  useEffect(() => {
    if (!companyId) return;
    loadJobs();
  }, [companyId]);

  const loadJobs = async () => {
    try {
      setLoading(true);
      const result = await employerService.getMyJobs(companyId, 0, 100);
      setJobs(result.data?.content || []);
      notifyPlanChanged();
    } catch (error) {
      console.error('Lỗi khi tải danh sách tin:', error.response?.data || error.message);
      showToast(tx("Không thể tải danh sách tin tuyển dụng từ hệ thống."));
    } finally {
      setLoading(false);
    }
  };

  // Hàm hiển thị thông báo Toast nhanh
  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3000);
  };

  // Đóng tin tuyển dụng (trước đây gọi nhầm API cập nhật trạng thái ĐƠN ứng tuyển → lỗi 500)
  const handleStatusChange = async (jobId, newStatus) => {
    if (!companyId || newStatus !== 'CLOSED') return;
    if (!window.confirm(tx("Đóng tin này? Ứng viên sẽ không thể nộp hồ sơ nữa."))) return;
    try {
      await employerService.closeJob(companyId, jobId);
      showToast(tx("Đã đóng tin tuyển dụng."));
      loadJobs();
    } catch (error) {
      console.error('Lỗi khi đóng tin:', error);
      showToast(error.response?.data?.message || tx("Có lỗi xảy ra khi đóng tin."));
    }
  };

  // Tin đã duyệt nhưng quá hạn nộp: không còn hiện ở trang tìm việc
  const isExpired = (job) => job.status === 'ACTIVE' && job.expiresAt && new Date(job.expiresAt) <= new Date();

  const toDateInput = (d) => {
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };

  const openExtend = (job) => {
    // Gợi ý: thêm 30 ngày tính từ hạn cũ (hoặc từ hôm nay nếu đã hết hạn)
    const base = job.expiresAt && new Date(job.expiresAt) > new Date() ? new Date(job.expiresAt) : new Date();
    base.setDate(base.getDate() + 30);
    setExtending({ job, date: toDateInput(base) });
  };

  const handleExtend = async () => {
    if (!extending?.date) return;
    setIsExtending(true);
    try {
      // Hạn nộp tính tới cuối ngày đã chọn
      await employerService.extendJobDeadline(companyId, extending.job.id, `${extending.date}T23:59:00`);
      showToast(tx("Đã gia hạn tin tuyển dụng."));
      setExtending(null);
      loadJobs();
    } catch (error) {
      showToast(error.response?.data?.message || tx("Không gia hạn được tin tuyển dụng."));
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

  const formatWorkType = (type) => {
    switch (type) {
      case 'FULL_TIME': return tx("Toàn thời gian");
      case 'PART_TIME': return tx("Bán thời gian");
      case 'INTERNSHIP': return tx("Thực tập sinh");
      case 'REMOTE': return tx("Làm việc từ xa");
      default: return type;
    }
  };

  return (
    <div className="relative">
      
      {/* Toast Notification Giao diện mới sạch sẽ */}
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
          /* Khung xương Skeleton Table đẹp đẽ thay cho Spinner quay tròn */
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
        ) : jobs.length === 0 ? (
          /* Trạng thái trống trống trải */
          <div className="text-center py-20 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
            <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-6 h-6 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
            </div>
            <p className="text-slate-500 font-medium mb-4">{tx("Doanh nghiệp của bạn chưa đăng tin tuyển dụng nào.")}</p>
            <Button onClick={() => navigate('/employer/jobs/create')} className="px-5 py-2.5 bg-slate-900 text-white rounded-xl text-sm font-medium hover:bg-slate-800 dark:bg-brand-600 dark:hover:bg-brand-500 transition-colors">
              {tx("Tạo bài đăng đầu tiên")}
            </Button>
          </div>
        ) : (
          /* Danh sách bảng tin chính thức */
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
                        <span className="text-slate-300">•</span>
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
                      {job.expiresAt ? new Date(job.expiresAt).toLocaleDateString(locale) : tx("Không giới hạn")}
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
                        
                        {/* Chỉ hiện nút Đóng tin nếu trạng thái là ACTIVE */}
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
      </div>
      <Modal
        isOpen={!!extending}
        onClose={() => !isExtending && setExtending(null)}
        title={tx("Gia hạn nộp hồ sơ")}
        description={extending?.job?.title}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setExtending(null)} disabled={isExtending}>{tx("Huỷ")}</Button>
            <Button onClick={handleExtend} isLoading={isExtending} disabled={!extending?.date}>{tx("Gia hạn")}</Button>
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
          {tx("Tin giữ nguyên nội dung và tiếp tục hiển thị ngay, không cần admin duyệt lại. Tối đa 365 ngày kể từ hôm nay.")}
        </p>
        </div>
      </Modal>
    </div>
  );
}