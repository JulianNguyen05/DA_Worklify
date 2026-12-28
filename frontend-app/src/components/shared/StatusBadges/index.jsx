import React from 'react';
import Badge from '../../common/Badge';
import { tx } from "@/i18n";

// Nhãn + màu thống nhất cho trạng thái tin tuyển dụng và đơn ứng tuyển.

export const JOB_STATUS = {
  ACTIVE: { label: tx("Đang mở"), variant: 'success' },
  PENDING: { label: tx("Chờ duyệt"), variant: 'warning' },
  CLOSED: { label: tx("Đã đóng"), variant: 'neutral' },
  EXPIRED: { label: tx("Hết hạn"), variant: 'neutral' },
  REJECTED: { label: tx("Bị từ chối"), variant: 'danger' },
};

export const APP_STATUS = {
  PENDING: { label: tx("Chờ xử lý"), variant: 'warning' },
  REVIEWED: { label: tx("Đã xem"), variant: 'info' },
  REVIEWING: { label: tx("Đang xem xét"), variant: 'info' },
  INTERVIEW_SCHEDULED: { label: tx("Phỏng vấn"), variant: 'purple' },
  ACCEPTED: { label: tx("Đã duyệt"), variant: 'success' },
  REJECTED: { label: tx("Bị từ chối"), variant: 'danger' },
  WITHDRAWN: { label: tx("Đã rút"), variant: 'neutral' },
};

export function JobStatusBadge({ status, label }) {
  const cfg = JOB_STATUS[status] ?? { label: status || tx("Không rõ"), variant: 'neutral' };
  return <Badge variant={cfg.variant} dot>{label || cfg.label}</Badge>;
}

export function AppStatusBadge({ status, label }) {
  const cfg = APP_STATUS[status] ?? { label: status || tx("Không rõ"), variant: 'neutral' };
  return <Badge variant={cfg.variant} dot>{label || cfg.label}</Badge>;
}
