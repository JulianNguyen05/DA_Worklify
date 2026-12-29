import React, { useState, useEffect, useRef } from 'react';
import { Link, useParams, useNavigate, useLocation } from 'react-router-dom';
import { MapPin, Wallet, Briefcase, Clock, Calendar, ArrowRight, Send, Heart, CheckCircle2, AlertCircle, Sparkles, RefreshCw, Layers, GraduationCap } from 'lucide-react';

import jobService from '../../../features/job/jobService';
import authService from '../../../features/auth/authService';
import applicationService from '../../../features/application/applicationService';
import candidateService from '../../../features/candidate/candidateService';
import matchingService, { getMatchingErrorMessage } from '../../../features/matching/matchingService';
import Button from '../../../components/common/Button';
import Modal from '../../../components/common/Modal';
import Toast from '../../../components/common/Toast';
import Card from '../../../components/common/Card';
import PageBand from '../../../components/common/PageBand';
import Avatar from '../../../components/common/Avatar';
import Select from '../../../components/common/Select';
import Textarea from '../../../components/common/Textarea';
import EmptyState from '../../../components/common/EmptyState';
import { PageLoader } from '../../../components/common/Spinner';
import { MatchScoreCard } from '../../../components/shared/MatchScore';
import CvAdvicePanel from '../../../components/shared/CvAdvicePanel';
import PlanQuotaHint from '../../../components/shared/PlanQuotaHint';
import { tx } from "@/i18n";
import { workTypeLabel, industryLabel } from "@/components/shared/jobLabels";
import { fetchAllPages } from "@/utils/fetchAllPages";
import { applyStateForJob, MAX_ATTEMPTS_PER_JOB } from "@/features/application/applyState";
import { getFileUrl } from "@/utils/fileUrl";
import { richTextHtml } from "@/utils/richText";
import { formatDate } from '@/utils/formatDate';

export default function JobDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  // Chuyển thẳng từ tin này sang tin khác (link trong chatbot): bỏ kết quả về muộn của tin trước
  const currentIdRef = useRef(id);
  currentIdRef.current = id;
  
  const [job, setJob] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  
  // State ứng tuyển
  const [isApplyModalOpen, setIsApplyModalOpen] = useState(false);
  const [cvList, setCvList] = useState([]);
  const [selectedCvId, setSelectedCvId] = useState('');
  const [coverLetter, setCoverLetter] = useState('');
  const [isApplying, setIsApplying] = useState(false);
  const [statusMsg, setStatusMsg] = useState({ type: null, message: '' });
  const [isSaved, setIsSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [notFoundMessage, setNotFoundMessage] = useState('');
  // 'none' | 'applied' | 'reapply' (đơn gần nhất đã rút / bị từ chối) | 'maxed' (đã nộp đủ số lần)
  const [applyState, setApplyState] = useState({ state: 'none', attempts: 0 });
  const alreadyApplied = applyState.state === 'applied';

  // State AI matching: điểm phù hợp giữa hồ sơ ứng viên và tin này
  const currentUser = authService.getCurrentUser();
  const [match, setMatch] = useState(null);
  const [isMatching, setIsMatching] = useState(false);
  const [matchError, setMatchError] = useState('');

  // Trợ lý AI gợi ý sửa hồ sơ (modal)
  const [isAdviceOpen, setIsAdviceOpen] = useState(false);
  const [hasAppliedAdvice, setHasAppliedAdvice] = useState(false);

  useEffect(() => {
    setMatch(null);
    setMatchError('');
    setIsMatching(false);
    setIsAdviceOpen(false);
    setHasAppliedAdvice(false);
    setIsApplyModalOpen(false);
    setCoverLetter('');
    setIsSaved(false);
    setApplyState({ state: 'none', attempts: 0 });
  }, [id]);

  const handleCloseAdvice = () => {
    setIsAdviceOpen(false);
    // Hồ sơ đã đổi -> chấm lại để điểm trên trang khớp với hồ sơ mới
    if (hasAppliedAdvice) {
      setHasAppliedAdvice(false);
      handleCheckMatch();
    }
  };

  const handleCheckMatch = async () => {
    setIsMatching(true);
    setMatchError('');
    try {
      const res = await matchingService.getMyMatchForJob(id);
      if (currentIdRef.current === id) setMatch(res.data);
    } catch (error) {
      if (currentIdRef.current === id) setMatchError(getMatchingErrorMessage(error));
    } finally {
      if (currentIdRef.current === id) setIsMatching(false);
    }
  };

  // Ẩn Toast sau 3 giây
  useEffect(() => {
    if (!statusMsg.message) return undefined;
    const timer = setTimeout(() => setStatusMsg({ type: null, message: '' }), 3000);
    return () => clearTimeout(timer);
  }, [statusMsg.message]);

  useEffect(() => {
    fetchJobDetail();
    // Ứng viên: biết tin này đã lưu / đã nộp chưa để hiện đúng trạng thái nút
    if (currentUser?.role === 'CANDIDATE') {
      jobService.getSavedJobIds()
        .then((res) => { if (currentIdRef.current === id) setIsSaved((res.data || []).includes(Number(id))); })
        .catch(() => {});
      refreshApplyState();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Duyệt hết các trang đơn (chỉ xem 100 đơn đầu thì ứng viên nộp nhiều thấy sai nút "Ứng tuyển")
  const refreshApplyState = () => {
    if (currentUser?.role !== 'CANDIDATE') return;
    fetchAllPages((page, size) => candidateService.getMyApplications(currentUser.userId, page, size).then((res) => res.data))
      .then((apps) => { if (currentIdRef.current === id) setApplyState(applyStateForJob(apps, id)); })
      .catch(() => {});
  };

  const fetchJobDetail = async () => {
    setIsLoading(true);
    try {
      const res = await jobService.getJobDetail(id);
      if (currentIdRef.current === id) setJob(res.data);
    } catch (error) {
      if (currentIdRef.current === id) {
        setJob(null);
        setNotFoundMessage(error.response?.data?.message || '');
      }
    } finally {
      if (currentIdRef.current === id) setIsLoading(false);
    }
  };

  const requireCandidate = (action) => {
    const user = authService.getCurrentUser();
    if (!user || user.role !== 'CANDIDATE') {
      setStatusMsg({ type: 'error', message: tx("Vui lòng đăng nhập tài khoản Ứng viên để {{v0}}!", { v0: action }) });
      setTimeout(() => navigate('/auth/login', { state: { from: location.pathname } }), 1500);
      return null;
    }
    return user;
  };

  const handleOpenApplyModal = async () => {
    const user = requireCandidate(tx("ứng tuyển"));
    if (!user) return;

    try {
      const res = await candidateService.getMyCVs(user.userId);
      setCvList(res.data || []);
      setIsApplyModalOpen(true);
    } catch (err) {
      setStatusMsg({ type: 'error', message: tx("Không thể tải danh sách CV của bạn.") });
    }
  };

  const handleApply = async () => {
    if (!selectedCvId) {
      setStatusMsg({ type: 'error', message: tx("Vui lòng chọn 1 CV để ứng tuyển!") });
      return;
    }

    setIsApplying(true);
    try {
      const user = authService.getCurrentUser();
      await applicationService.submitApplication(user.userId, {
        jobId: job.id,
        cvId: selectedCvId,
        coverLetter: coverLetter
      });
      setStatusMsg({ type: 'success', message: tx("🎉 Đã nộp hồ sơ ứng tuyển thành công!") });
      setIsApplyModalOpen(false);
      setApplyState((prev) => ({ state: 'applied', attempts: prev.attempts + 1 }));
    } catch (err) {
      // Backend trả lý do cụ thể: đã nộp rồi, tin hết hạn/đã đóng, CV không hợp lệ...
      const message = err.response?.data?.message || tx("Ứng tuyển thất bại, vui lòng thử lại.");
      setStatusMsg({ type: 'error', message });
      if (err.response?.status === 409) refreshApplyState();
    } finally {
      setIsApplying(false);
    }
  };

  const toggleSaveJob = async () => {
    if (!requireCandidate(tx("lưu tin"))) return;
    setIsSaving(true);
    try {
      if (isSaved) {
        await jobService.unsaveJob(job.id);
        setIsSaved(false);
        setStatusMsg({ type: 'success', message: tx("Đã bỏ lưu tin.") });
      } else {
        await jobService.saveJob(job.id);
        setIsSaved(true);
        setStatusMsg({ type: 'success', message: tx("Đã lưu tin tuyển dụng!") });
      }
    } catch (err) {
      setStatusMsg({ type: 'error', message: err.response?.data?.message || tx("Không thể lưu tin, vui lòng thử lại.") });
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) return <PageLoader label={tx("Đang tải chi tiết công việc...")} />;

  if (!job) {
    return (
      <div className="page-container py-16">
        <Card>
          <EmptyState icon={Briefcase} title={tx("Không xem được tin này")} description={(applyState.state !== "none" && notFoundMessage) || tx("Tin có thể đã bị gỡ hoặc hết hạn.")} />
        </Card>
      </div>
    );
  }

  // Đồng bộ JSON (hỗ trợ nhiều cấu trúc backend)
  const actualCompanyName =
    job.company?.companyName ||
    job.company?.name ||
    job.companyName ||
    job.company_name ||
    tx("Nhà tuyển dụng");

  const actualLogoUrl =
    job.company?.logoUrl ||
    job.company?.logo_url ||
    job.companyLogo ||
    job.company_logo ||
    job.logoUrl ||
    job.logo_url;

  const actualSalaryRange = job.salaryRange || job.salary_range;
  const actualCreatedAt = job.createdAt || job.created_at;
  const companyPath = `/companies/${job.companyId || job.company_id || job.company?.id}`;

  // Công ty đang chờ duyệt lại hồ sơ thì trang công ty tạm ẩn: không dẫn tới trang 404
  const companyPageAvailable = job.companyPageAvailable !== false;

  let displayLogo = null;
  if (actualLogoUrl) {
    displayLogo = getFileUrl(actualLogoUrl);
  }

  const workTypeText = workTypeLabel(job.workType);
  // Backend tính sẵn: tin ACTIVE và chưa quá hạn nộp
  const isOpen = job.openForApplications !== false;
  const isEmployerOrAdmin = currentUser && currentUser.role !== 'CANDIDATE';

  const overview = [
    { icon: Wallet, label: tx("Mức lương"), value: actualSalaryRange || tx("Thỏa thuận") },
    { icon: MapPin, label: tx("Địa điểm"), value: job.location || tx("Chưa cập nhật") },
    { icon: Briefcase, label: tx("Hình thức làm việc"), value: workTypeText || '—' },
    ...(job.industry ? [{ icon: Layers, label: tx("Lĩnh vực"), value: industryLabel(job.industry) }] : []),
    { icon: Calendar, label: tx("Hạn nộp hồ sơ"), value: formatDate(job.expiresAt, tx("Đang mở")) },
    { icon: Clock, label: tx("Ngày đăng tin"), value: formatDate(actualCreatedAt, tx("Mới đây")) },
  ];

  return (
    <div className="pb-16">
      {statusMsg.type && (
        <div className="fixed right-4 top-20 z-[70] w-[min(380px,calc(100vw-2rem))] shadow-raised">
          <Toast type={statusMsg.type} message={statusMsg.message} />
        </div>
      )}

      {/* ================= HEADER ================= */}
      <section className="page-container pt-8">
        <PageBand art={false}>
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-start gap-4 sm:gap-5">
              <Avatar src={displayLogo} name={actualCompanyName} size="xl" square className="rounded-2xl" />
              <div className="min-w-0">
                <h1 className="font-display text-3xl font-bold leading-tight tracking-tight text-slate-900 sm:text-4xl">{job.title}</h1>
                <button
                  type="button"
                  onClick={() => navigate(companyPath)}
                  disabled={!companyPageAvailable}
                  className="mt-1.5 text-left text-[15px] font-medium text-slate-600 enabled:hover:text-brand-700"
                >
                  {actualCompanyName}
                </button>
                <div className="mt-3 flex flex-wrap gap-2 text-sm">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700">
                    <Wallet className="h-4 w-4" /> {actualSalaryRange || tx("Thỏa thuận")}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                    <MapPin className="h-4 w-4" /> {job.location || tx("Chưa cập nhật")}
                  </span>
                  {workTypeText && (
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                      <Briefcase className="h-4 w-4" /> {workTypeText}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 gap-2">
              <Button
                onClick={toggleSaveJob}
                variant="outline"
                size="lg"
                isLoading={isSaving}
                disabled={isEmployerOrAdmin}
                aria-label={isSaved ? tx("Đã lưu tin") : tx("Lưu tin")}
                className={isSaved ? 'border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-50' : ''}
              >
                <Heart key={String(isSaved)} className={`h-[18px] w-[18px] ${isSaved ? 'pop fill-rose-500' : ''}`} />
                <span className="hidden sm:inline">{isSaved ? tx("Đã lưu tin") : tx("Lưu tin")}</span>
              </Button>
              {alreadyApplied ? (
                <Button size="lg" variant="secondary" disabled className="flex-1 sm:flex-none sm:px-8">
                  <CheckCircle2 className="h-[18px] w-[18px]" /> {tx("Đã ứng tuyển")}
                </Button>
              ) : applyState.state === 'maxed' ? (
                <Button size="lg" variant="secondary" disabled className="flex-1 sm:flex-none sm:px-8"
                  title={tx("Mỗi tin chỉ nộp được tối đa {{n}} lần.", { n: MAX_ATTEMPTS_PER_JOB })}>
                  <AlertCircle className="h-[18px] w-[18px]" /> {tx("Đã nộp đủ {{n}} lần", { n: MAX_ATTEMPTS_PER_JOB })}
                </Button>
              ) : !isOpen ? (
                <Button size="lg" variant="secondary" disabled className="flex-1 sm:flex-none sm:px-8">
                  <AlertCircle className="h-[18px] w-[18px]" />
                  {job.status === 'ACTIVE' ? tx("Đã hết hạn nộp") : tx("Đã ngừng nhận hồ sơ")}
                </Button>
              ) : (
                <Button
                  onClick={handleOpenApplyModal}
                  size="lg"
                  disabled={isEmployerOrAdmin}
                  className="flex-1 sm:flex-none sm:px-8"
                >
                  <Send className="h-[18px] w-[18px]" />
                  {applyState.state === 'reapply' ? tx("Ứng tuyển lại") : tx("Ứng tuyển ngay")}
                </Button>
              )}
            </div>
          </div>
        </PageBand>
      </section>

      {/* ================= NỘI DUNG ================= */}
      <div className="page-container mt-8 grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        {/* Cột trái: chi tiết */}
        <Card className="p-6 sm:p-8 lg:col-span-2">
          <section>
            <h2 className="text-lg font-semibold text-slate-900">{tx("Mô tả công việc")}</h2>
            <div
              className="prose prose-sm prose-slate mt-3 max-w-none leading-relaxed text-slate-600"
              dangerouslySetInnerHTML={richTextHtml(job.description)}
            />
          </section>

          {job.requirements && (
            <section className="mt-8 border-t border-slate-100 pt-8">
              <h2 className="text-lg font-semibold text-slate-900">{tx("Yêu cầu ứng viên")}</h2>
              <div
                className="prose prose-sm prose-slate mt-3 max-w-none leading-relaxed text-slate-600"
                dangerouslySetInnerHTML={richTextHtml(job.requirements)}
              />
            </section>
          )}
        </Card>

        {/* Cột phải */}
        <div className="space-y-6 lg:sticky lg:top-24">
          {/* AI MATCHING: chỉ hiện cho khách và ứng viên (nhà tuyển dụng/admin không có hồ sơ ứng viên) */}
          {(!currentUser || currentUser.role === 'CANDIDATE') && (
            <Card className="overflow-hidden">
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                <h3 className="flex items-center gap-2 text-[15px] font-semibold text-slate-900">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-600 text-white">
                    <Sparkles className="h-4 w-4" />
                  </span>
                  {tx("Mức độ phù hợp với bạn")}
                </h3>
                {match && (
                  <button
                    type="button"
                    onClick={handleCheckMatch}
                    disabled={isMatching}
                    title={tx("Chấm lại sau khi cập nhật hồ sơ")}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-surface hover:text-brand-600 disabled:opacity-50"
                  >
                    <RefreshCw className={`h-4 w-4 ${isMatching ? 'animate-spin' : ''}`} />
                  </button>
                )}
              </div>

              <div className="p-5">
                {match ? (
                  <>
                    <MatchScoreCard match={match} />
                    <Button variant="outline" onClick={() => setIsAdviceOpen(true)} className="mt-4 w-full">
                      <Sparkles className="h-4 w-4 text-brand-600" /> {tx("Nhờ AI gợi ý sửa hồ sơ")}
                    </Button>
                    <PlanQuotaHint feature="AI_ADVICE_PER_MONTH" className="mt-2 text-center" />
                    <Link to={`/candidate/skill-map?goal=${id}`} className="mt-3 flex items-center justify-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-700">
                      <GraduationCap className="h-4 w-4" /> {tx("Xem nên học gì để hợp việc này")}
                    </Link>
                  </>
                ) : (
                  <>
                    <p className="mb-4 text-sm leading-relaxed text-slate-500">
                      {tx("AI so sánh hồ sơ online của bạn với yêu cầu của công việc này và chỉ ra kỹ năng còn thiếu.")}
                    </p>
                    {matchError && (
                      <div className="mb-4 flex gap-2 rounded-lg border border-rose-100 bg-rose-50 p-3 text-sm text-rose-700">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>
                          {matchError}{' '}
                          {matchError.includes("hồ sơ") && (
                            <button type="button" className="font-semibold underline" onClick={() => navigate('/candidate/profile')}>
                              {tx("Cập nhật hồ sơ")}
                            </button>
                          )}
                        </span>
                      </div>
                    )}
                    {currentUser ? (
                      <Button onClick={handleCheckMatch} isLoading={isMatching} className="w-full">
                        {!isMatching && <Sparkles className="h-4 w-4" />}
                        {isMatching ? tx("AI đang chấm điểm...") : tx("Xem mức độ phù hợp")}
                      </Button>
                    ) : (
                      <Button variant="outline" onClick={() => navigate('/auth/login')} className="w-full">
                        {tx("Đăng nhập tài khoản ứng viên để xem")}
                      </Button>
                    )}
                  </>
                )}
              </div>
            </Card>
          )}

          <Card className="p-5">
            <h3 className="text-[15px] font-semibold text-slate-900">{tx("Tổng quan công việc")}</h3>
            <dl className="mt-4 space-y-4">
              {overview.map(({ icon: Icon, label, value }) => (
                <div key={label} className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <div className="min-w-0">
                    <dt className="text-xs text-slate-500">{label}</dt>
                    <dd className="text-sm font-semibold text-slate-900">{value}</dd>
                  </div>
                </div>
              ))}
            </dl>

            <div className="mt-5 flex items-center gap-3 border-t border-slate-100 pt-5">
              <Avatar src={displayLogo} name={actualCompanyName} square />
              <div className="min-w-0 flex-1">
                <p className="text-xs text-slate-500">{tx("Được đăng bởi")}</p>
                <p className="truncate text-sm font-semibold text-slate-900">{actualCompanyName}</p>
              </div>
              {companyPageAvailable && (
                <Button variant="ghost" size="sm" onClick={() => navigate(companyPath)}>
                  {tx("Xem")} <ArrowRight className="h-4 w-4" />
                </Button>
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* ================= MODAL TRỢ LÝ AI SỬA HỒ SƠ ================= */}
      <Modal isOpen={isAdviceOpen} onClose={handleCloseAdvice} size="xl" title={tx("Trợ lý AI: gợi ý sửa hồ sơ cho công việc này")}>
        {isAdviceOpen && <CvAdvicePanel jobId={id} onApplied={() => setHasAppliedAdvice(true)} />}
      </Modal>

      {/* ================= MODAL ỨNG TUYỂN ================= */}
      <Modal
        isOpen={isApplyModalOpen}
        onClose={() => setIsApplyModalOpen(false)}
        size="md"
        title={tx("Ứng tuyển công việc này")}
        footer={
          <>
            <Button variant="outline" onClick={() => setIsApplyModalOpen(false)}>{tx("Hủy")}</Button>
            <Button onClick={handleApply} isLoading={isApplying} disabled={cvList.length === 0}>
              <Send className="h-4 w-4" /> {tx("Gửi hồ sơ")}
            </Button>
          </>
        }
      >
        <div className="space-y-5 p-5">
          <div className="flex items-start gap-3 rounded-lg border border-brand-100 bg-brand-50 p-3.5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
            <p className="text-sm text-brand-900">
              {tx("Bạn đang ứng tuyển vị trí")} <span className="font-semibold">{job.title}</span> {tx("tại")}{' '}
              <span className="font-semibold">{actualCompanyName}</span>.
            </p>
          </div>

          <div>
            <Select
              label={tx("Chọn CV của bạn")}
              required
              name="apply-cv"
              onChange={(e) => setSelectedCvId(e.target.value)}
              value={selectedCvId}
            >
              <option value="" disabled>{tx("-- Vui lòng chọn CV --")}</option>
              {cvList.map(cv => (
                <option key={cv.id} value={cv.id}>
                  {cv.fileName || tx("CV tạo hệ thống ({{v0}})", { v0: formatDate(cv.createdAt) })}
                </option>
              ))}
            </Select>
            {cvList.length === 0 && (
              <p className="mt-1.5 text-sm text-rose-600">{tx("Bạn chưa có CV nào. Hãy vào trang cá nhân để Upload hoặc tạo CV nhé.")}</p>
            )}
          </div>

          <Textarea
            label={tx("Thư giới thiệu (Cover Letter)")}
            name="apply-cover"
            rows={5}
            placeholder={tx("Viết vài lời giới thiệu điểm mạnh của bạn để thu hút nhà tuyển dụng...")}
            value={coverLetter}
            onChange={(e) => setCoverLetter(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
}
