import React, { useState, useEffect } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import employerService from "../../../features/employer/employerService";
import cvFileService from "@/features/files/cvFileService";
import authService from "../../../features/auth/authService";
import Button from "../../../components/common/Button";
import Toast from "../../../components/common/Toast";
import {
  ArrowLeft,
  Mail,
  Phone,
  FileText,
  CheckCircle,
  XCircle,
  Clock,
  User,
  Briefcase,
  Eye,
  Loader2,
  SearchX,
} from "lucide-react";
import EmptyState from "../../../components/common/EmptyState";
import { AppStatusBadge } from "../../../components/shared/StatusBadges";
import {
  APPLICATION_STATUS_LABEL,
  STATUS_ACTIONS,
  getNextStatuses,
} from "../../../components/shared/applicationFlow";
import { tx } from "@/i18n";
import { confirmDialog } from '@/components/common/ConfirmDialog';
import { formatDate } from '@/utils/formatDate';
import InterviewCard from '@/components/shared/InterviewCard';
import InterviewFormModal from '@/components/shared/InterviewFormModal';

const NEXT_ACTION_LONG_LABEL = {
  REVIEWED: tx("Đánh dấu đã xem"),
  INTERVIEW_SCHEDULED: tx("Mời phỏng vấn"),
  ACCEPTED: tx("Nhận ứng viên"),
  REJECTED: tx("Loại hồ sơ"),
};

export default function ApplicationDetailPage() {
  const { id } = useParams(); // ID của application
  const navigate = useNavigate();

  const [application, setApplication] = useState(null);
  const [companyId, setCompanyId] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState({ type: null, message: "" });

  // 1. TẢI DỮ LIỆU THẬT TỪ BACKEND
  useEffect(() => {
    const fetchDetail = async () => {
      setIsLoading(true);
      try {
        // Lấy companyId của nhà tuyển dụng đang đăng nhập
        const user = authService.getCurrentUser();
        if (user?.userId) {
          const profileRes = await employerService.getCompanyProfile(
            user.userId,
          );
          setCompanyId(profileRes.data?.id);
        }

        // Gọi API lấy chi tiết đơn ứng tuyển
        const res = await employerService.getApplicationById(id);
        setApplication(res.data);
      } catch (error) {
        setStatusMsg({
          type: "error",
          message: tx("Không thể tải chi tiết hồ sơ từ hệ thống."),
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchDetail();
  }, [id]);

  // 2. XỬ LÝ CẬP NHẬT TRẠNG THÁI (DUYỆT/LOẠI)
  const [updatingStatus, setUpdatingStatus] = useState(null);
  const [statusNote, setStatusNote] = useState("");

  // Lịch phỏng vấn: danh sách hồ sơ mở trang này kèm ?interview=1 để đặt lịch ngay
  const [searchParams, setSearchParams] = useSearchParams();
  const [interviewOpen, setInterviewOpen] = useState(searchParams.get("interview") === "1");
  const canSchedule = ["REVIEWED", "INTERVIEW_SCHEDULED"].includes(application?.status);
  const closeInterviewForm = () => {
    setInterviewOpen(false);
    if (searchParams.has("interview")) setSearchParams({}, { replace: true });
  };
  const handleInterviewSaved = (updated) => {
    setApplication((prev) => ({ ...prev, ...updated }));
    closeInterviewForm();
    setStatusMsg({ type: "success", message: tx("Đã gửi lịch phỏng vấn. Ứng viên sẽ nhận thông báo và email.") });
  };
  const handleAction = async (newStatus) => {
    if (updatingStatus) return; // đang gửi một thao tác: chặn bấm lặp
    if (newStatus === "INTERVIEW_SCHEDULED") {
      setInterviewOpen(true); // mời phỏng vấn = đặt lịch
      return;
    }
    if (newStatus === "REJECTED" && !(await confirmDialog({ title: tx("Loại hồ sơ"), message: tx("Loại hồ sơ này? Thao tác không thể hoàn tác."), confirmText: tx("Loại"), danger: true }))) return;
    setUpdatingStatus(newStatus);
    try {
      if (!companyId) {
        setStatusMsg({ type: "error", message: tx("Không xác định được công ty sở hữu.") });
        return;
      }

      const res = await employerService.updateApplicationStatus(companyId, id, newStatus, statusNote);
      setStatusMsg({
        type: "success",
        message: tx("Đã chuyển hồ sơ sang: {{v0}}. Ứng viên sẽ nhận email thông báo.", { v0: APPLICATION_STATUS_LABEL[newStatus] }),
      });
      setStatusNote("");

      // Backend trả đơn đã cập nhật (kèm nextStatuses mới)
      setApplication((prev) => ({ ...prev, ...(res?.data || { status: newStatus, nextStatuses: undefined }) }));
    } catch (error) {
      setStatusMsg({
        type: "error",
        message: error.response?.data?.message || tx("Cập nhật trạng thái thất bại."),
      });
    } finally {
      setUpdatingStatus(null);
    }
  };

  // Mở trang hồ sơ đầy đủ của ứng viên
  const handleViewProfile = () => {
    if (!application?.candidateId) {
      setStatusMsg({
        type: "error",
        message: tx("Không xác định được ứng viên để xem hồ sơ."),
      });
      return;
    }
    navigate(`/employer/candidates/${application.candidateId}`);
  };

  const getStatusBadge = (status) => (
    <AppStatusBadge status={status} label={APPLICATION_STATUS_LABEL[status]} />
  );

  // Nếu đang gọi API
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-20 text-brand-600">
        <Loader2 className="h-10 w-10 animate-spin" />
        <p className="font-medium text-slate-500">{tx("Đang tải thông tin hồ sơ...")}</p>
      </div>
    );
  }

  // Nếu API lỗi hoặc không tìm thấy
  if (!application) {
    return (
      <div className="card mx-auto max-w-xl">
        <EmptyState
          icon={SearchX}
          title={tx("Không tìm thấy hồ sơ ứng tuyển")}
          description={tx("Hồ sơ có thể đã bị ứng viên rút hoặc không thuộc công ty của bạn.")}
          action={<Button variant="outline" onClick={() => navigate("/employer/applications")}><ArrowLeft className="h-4 w-4" />{tx("Về danh sách hồ sơ")}</Button>}
        />
      </div>
    );
  }

  const handleViewCV = async () => {
    try {
      await cvFileService.openCvPdf(application.cvId);
    } catch (error) {
      console.error(error);
      setStatusMsg({
        type: "error",
        message: tx("Lỗi! Không thể tải được file CV từ máy chủ."),
      });
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-10">
      {statusMsg.message && (
        <Toast
          type={statusMsg.type}
          message={statusMsg.message}
          onClose={() => setStatusMsg({ type: null, message: "" })}
        />
      )}

      {interviewOpen && canSchedule && companyId && (
        <InterviewFormModal companyId={companyId} application={application} onClose={closeInterviewForm} onSaved={handleInterviewSaved} />
      )}

      {/* HEADER: INFO CHUNG */}
      <div className="card flex flex-col md:flex-row justify-between items-start md:items-center p-6 gap-4">
        <div>
          <button
            onClick={() => navigate(-1)}
            className="text-slate-500 hover:text-brand-600 flex items-center gap-1 text-sm font-medium mb-4 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> {tx("Quay lại danh sách")}
          </button>

          <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-3">
            <div className="p-2 bg-brand-50 rounded-full text-brand-600">
              <User className="w-6 h-6" />
            </div>
            {application.candidateName ||
              tx("Ứng viên ID: {{v0}}", { v0: application.candidateId })}
          </h1>

          <p className="text-slate-600 mt-2 flex items-center gap-2 text-md">
            <Briefcase className="w-4.5 h-4.5 text-slate-400" />
            {tx("Ứng tuyển vị trí:")}{" "}
            <span className="font-bold text-slate-800">
              {application.jobTitle || tx("Chưa cập nhật")}
            </span>
          </p>

          {/* Nút xem hồ sơ đầy đủ của ứng viên */}
          <button
            onClick={handleViewProfile}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-surface text-brand-600 border-2 border-brand-100 hover:bg-brand-50 hover:border-brand-300 rounded-xl text-sm font-bold transition-colors"
          >
            <User className="w-4 h-4" /> {tx("Xem hồ sơ ứng viên")}
          </button>
        </div>

        <div className="flex flex-col items-end gap-3 bg-slate-50 p-4 rounded-xl border border-slate-100 min-w-[200px]">
          {getStatusBadge(application.status)}
          <span className="text-sm text-slate-500 font-medium flex items-center gap-1.5">
            <Clock className="w-4 h-4" />
            {tx("Ngày nộp:")}{" "}
            {formatDate(application.appliedAt, "—")}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* CỘT TRÁI: LIÊN HỆ & DUYỆT */}
        <div className="md:col-span-1 space-y-6">
          <div className="card p-6">
            <h3 className="text-lg font-bold text-slate-900 mb-4 border-b border-slate-100 pb-3">
              {tx("Thông tin liên hệ")}
            </h3>

            <div className="space-y-5">
              <div className="flex items-start gap-3">
                <div className="p-2 bg-slate-50 rounded-lg">
                  <Mail className="w-5 h-5 text-slate-500" />
                </div>
                <div>
                  <p className="text-xs text-slate-500 font-medium uppercase tracking-wider mb-1">
                    Email
                  </p>
                  <p className="text-sm font-bold text-slate-800 break-all">
                    {application.candidateEmail || tx("Đang cập nhật...")}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="p-2 bg-slate-50 rounded-lg">
                  <Phone className="w-5 h-5 text-slate-500" />
                </div>
                <div>
                  <p className="text-xs text-slate-500 font-medium uppercase tracking-wider mb-1">
                    {tx("Số điện thoại")}
                  </p>
                  <p className="text-sm font-bold text-slate-800">
                    {application.candidatePhone || tx("Đang cập nhật...")}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="card p-6">
            <h3 className="text-lg font-bold text-slate-900 mb-4 border-b border-slate-100 pb-3">
              {tx("Quyết định")}
            </h3>
            {/* Các bước hợp lệ theo quy trình: Chờ duyệt → Đã xem → Mời phỏng vấn → Nhận / Loại */}
            {application.statusNote && (
              <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {tx("Lời nhắn đã gửi ứng viên")}
                </p>
                <p className="whitespace-pre-wrap text-slate-700">{application.statusNote}</p>
              </div>
            )}
            {getNextStatuses(application).length > 0 && (
              <div className="mb-4">
                <label htmlFor="status-note" className="mb-1 block text-sm font-medium text-slate-700">
                  {tx("Lời nhắn gửi ứng viên (không bắt buộc)")}
                </label>
                <textarea
                  id="status-note"
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  maxLength={1000}
                  rows={3}
                  placeholder={tx("VD: lý do từ chối, ngày nhận việc, giấy tờ cần mang...")}
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                />
                <p className="mt-1 text-xs text-slate-500">
                  {tx("Lời nhắn được gửi kèm email báo trạng thái và hiện ở trang ứng tuyển của ứng viên.")}
                </p>
              </div>
            )}
            <div className="flex flex-col gap-3">
              {getNextStatuses(application).length === 0 ? (
                <p className="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500">
                  {tx("Hồ sơ đã có kết quả:")} <b>{APPLICATION_STATUS_LABEL[application.status]}</b>.
                </p>
              ) : (
                getNextStatuses(application).map((next) => (
                  <Button
                    key={next}
                    variant={STATUS_ACTIONS[next].variant}
                    isLoading={updatingStatus === next}
                    disabled={updatingStatus != null}
                    onClick={() => handleAction(next)}
                    className="w-full"
                  >
                    {next === "ACCEPTED" && <CheckCircle className="w-5 h-5" />}
                    {next === "REJECTED" && <XCircle className="w-5 h-5" />}
                    {next === "REVIEWED" && <Eye className="w-5 h-5" />}
                    {next === "INTERVIEW_SCHEDULED" && <Clock className="w-5 h-5" />}
                    {NEXT_ACTION_LONG_LABEL[next]}
                  </Button>
                ))
              )}
            </div>
          </div>
        </div>

        {/* CỘT PHẢI: COVER LETTER & CV */}
        <div className="md:col-span-2 space-y-6">
          {application.interview ? (
            <InterviewCard interview={application.interview}>
              {application.status === "INTERVIEW_SCHEDULED" && (
                <Button size="sm" variant={application.interview.status === "CHANGE_REQUESTED" ? "primary" : "outline"} onClick={() => setInterviewOpen(true)}>
                  <Clock className="h-4 w-4" /> {tx("Đổi lịch phỏng vấn")}
                </Button>
              )}
            </InterviewCard>
          ) : application.status === "INTERVIEW_SCHEDULED" && (
            <div className="card flex flex-wrap items-center justify-between gap-3 p-5">
              <p className="text-sm text-slate-600">{tx("Đơn này đã mời phỏng vấn nhưng chưa có lịch cụ thể.")}</p>
              <Button size="sm" onClick={() => setInterviewOpen(true)}><Clock className="h-4 w-4" /> {tx("Đặt lịch phỏng vấn")}</Button>
            </div>
          )}
          <div className="card p-6">
            <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2 border-b border-slate-100 pb-3">
              {tx("Thư giới thiệu (Cover Letter)")}
            </h3>
            {application.coverLetter ? (
              <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed bg-slate-50 p-5 rounded-xl border border-slate-200 shadow-inner">
                {application.coverLetter}
              </p>
            ) : (
              <p className="text-slate-400 text-sm italic bg-slate-50 p-4 rounded-xl text-center">
                {tx("Ứng viên không viết thư giới thiệu.")}
              </p>
            )}
          </div>

          <div className="card p-6">
            <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2 border-b border-slate-100 pb-3">
              <FileText className="w-5 h-5 text-brand-500" /> {tx("Hồ sơ đính kèm (CV)")}
            </h3>
            {application.cvFileName ? (
              <div className="flex items-center justify-between p-5 bg-brand-50/40 border border-brand-100 rounded-xl hover:border-brand-300 transition-colors group">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-brand-100 rounded-xl text-brand-600 group-hover:bg-brand-600 group-hover:text-white transition-colors">
                    <FileText className="w-7 h-7" />
                  </div>
                  <div>
                    <p className="font-bold text-slate-900 text-base flex items-center gap-2">
                      {/* Dùng split để cắt chuỗi theo dấu '/', sau đó lấy phần tử cuối cùng (pop) */}
                      {application.cvFileName
                        ? application.cvFileName
                            .split("/")
                            .pop()
                            .split("\\")
                            .pop()
                        : tx("Hồ sơ đính kèm")}
                    </p>
                    <p className="text-xs text-slate-500 font-medium mt-0.5">
                      {tx("Tài liệu đính kèm")}
                    </p>
                  </div>
                </div>
                {/* Đường dẫn tải CV thực tế. Bạn cấu hình URL trỏ về API /api/v1/files/ của bạn nhé */}
                <button
                  onClick={handleViewCV}
                  className="card px-5 py-2.5 text-sm font-bold text-brand-600 hover:bg-brand-50 hover:border-brand-300 transition-all flex items-center gap-2 cursor-pointer"
                >
                  {tx("Tải / Xem CV")}
                </button>
              </div>
            ) : (
              <p className="text-slate-400 text-sm italic bg-slate-50 p-4 rounded-xl text-center">
                {tx("Đơn này không còn CV đính kèm (ứng viên đã xoá CV sau khi đơn có kết quả).")}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
