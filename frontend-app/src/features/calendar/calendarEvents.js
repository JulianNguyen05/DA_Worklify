import { AlertCircle, CheckCircle2, Clock, RefreshCw } from 'lucide-react';
import { isPast } from '@/utils/serverDate';
import { tx } from '@/i18n';

/**
 * Trạng thái lịch hẹn theo góc nhìn từng vai trò: `action` = đang chờ chính người xem xử lý.
 * Mỗi trạng thái có biểu tượng riêng để không chỉ phân biệt bằng màu.
 */
const WAITING = { icon: Clock, tone: 'bg-slate-100 text-slate-700' };
const ACTION = { icon: AlertCircle, tone: 'bg-amber-100 text-amber-800', action: true };
const CONFIRMED = { icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-700', label: tx("Đã xác nhận") };

export const INTERVIEW_STATUS = {
  CANDIDATE: {
    PROPOSED: { ...ACTION, label: tx("Cần bạn xác nhận") },
    CONFIRMED,
    CHANGE_REQUESTED: { ...WAITING, icon: RefreshCw, label: tx("Đã xin đổi, chờ lịch mới") },
  },
  EMPLOYER: {
    PROPOSED: { ...WAITING, label: tx("Chờ ứng viên xác nhận") },
    CONFIRMED,
    CHANGE_REQUESTED: { ...ACTION, icon: RefreshCw, label: tx("Ứng viên xin đổi lịch") },
  },
};

export const isInterview = (event) => event.type === 'INTERVIEW';

export const interviewStatus = (event, role) => INTERVIEW_STATUS[role][event.interviewStatus];

/** Buổi hẹn chưa diễn ra và đang chờ người xem trả lời / gửi lịch mới. */
export const needsAction = (event, role, now) =>
  isInterview(event) && !isPast(event.at, now) && !!interviewStatus(event, role)?.action;

/** Trang mở ra khi bấm vào một mục. */
export function eventLink(event, role) {
  if (isInterview(event)) {
    return role === 'EMPLOYER'
      ? `/employer/applications/${event.applicationId}`
      : `/candidate/applications?application=${event.applicationId}`;
  }
  return event.type === 'JOB_DEADLINE' ? `/employer/jobs/edit/${event.jobId}` : `/jobs/${event.jobId}`;
}
