import { AlertCircle, CheckCircle2, Clock, RefreshCw, Users } from 'lucide-react';
import { isPast } from '@/utils/serverDate';
import { tx } from '@/i18n';

/**
 * Trạng thái lịch hẹn theo góc nhìn từng vai trò: `action` = đang chờ chính người xem xử lý.
 * Mỗi trạng thái có màu và biểu tượng riêng (không chỉ phân biệt bằng màu): cam = cần xử lý, xanh lá = đã xác nhận,
 * tím = đang chờ bên kia. `solid` kèm theme-light để giữ nền đậm chữ trắng ở cả giao diện tối.
 */
const WAITING = {
  icon: Clock, tone: 'bg-violet-100 text-violet-800', text: 'text-violet-700',
  solid: 'theme-light bg-violet-600 text-white', hover: 'hover:bg-violet-500',
  soft: 'bg-violet-50', border: 'border-violet-300',
};
const ACTION = {
  icon: AlertCircle, tone: 'bg-orange-100 text-orange-800', text: 'text-orange-700', action: true,
  solid: 'theme-light bg-orange-700 text-white', hover: 'hover:bg-orange-600',
  soft: 'bg-orange-50', border: 'border-orange-300',
};
const CONFIRMED = {
  icon: CheckCircle2, tone: 'bg-emerald-100 text-emerald-800', text: 'text-emerald-700', label: tx("Đã xác nhận"),
  solid: 'theme-light bg-emerald-700 text-white', hover: 'hover:bg-emerald-600',
  soft: 'bg-emerald-50', border: 'border-emerald-300',
};
/** Trạng thái lạ (backend thêm mới) vẫn hiện được như một buổi hẹn, chỉ không có nhãn. */
const UNKNOWN = { ...WAITING, icon: Users };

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

export const interviewStatus = (event, role) => INTERVIEW_STATUS[role][event.interviewStatus] || UNKNOWN;

/** Buổi hẹn chưa diễn ra và đang chờ người xem trả lời / gửi lịch mới. */
export const needsAction = (event, role, now) =>
  isInterview(event) && !isPast(event.at, now) && !!interviewStatus(event, role).action;

/** Buổi hẹn đại diện cho một ngày: cần xử lý trước, rồi tới buổi chưa diễn ra. */
export function mainInterview(events, role) {
  const interviews = events.filter(isInterview);
  return interviews.find((e) => needsAction(e, role)) || interviews.find((e) => !isPast(e.at)) || interviews[0];
}

/** Trang mở ra khi bấm vào một mục. */
export function eventLink(event, role) {
  if (isInterview(event)) {
    return role === 'EMPLOYER'
      ? `/employer/applications/${event.applicationId}`
      : `/candidate/applications?application=${event.applicationId}`;
  }
  return event.type === 'JOB_DEADLINE' ? `/employer/jobs/edit/${event.jobId}` : `/jobs/${event.jobId}`;
}
