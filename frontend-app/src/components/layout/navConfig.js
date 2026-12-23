import {
  LayoutDashboard, Briefcase, Building2, UserRound, FileText, Send, Settings,
  PlusCircle, Users, UserSearch, ShieldCheck, FileCheck2, Tags, BadgeCheck, BarChart3, Heart, Crown, CalendarDays,
} from 'lucide-react';
import { tx } from "@/i18n";

// Cấu hình điều hướng theo vai trò — dùng chung cho Navbar, Sidebar và menu người dùng.

export const PUBLIC_LINKS = [
  { name: tx("Việc làm"), path: '/jobs', icon: Briefcase },
  { name: tx("Công ty"), path: '/companies', icon: Building2 },
  { name: tx("Bảng giá"), path: '/pricing', icon: Crown },
];

export const CANDIDATE_LINKS = [
  { name: tx("Tổng quan"), path: '/candidate/dashboard', icon: LayoutDashboard },
  { name: tx("Việc làm"), path: '/jobs', icon: Briefcase },
  { name: tx("Công ty"), path: '/companies', icon: Building2 },
  { name: tx("Hồ sơ"), path: '/candidate/profile', icon: UserRound },
  { name: tx("CV của tôi"), path: '/candidate/cv-manager', icon: FileText },
  { name: tx("Đơn ứng tuyển"), path: '/candidate/applications', icon: Send },
  { name: tx("Lịch"), path: '/candidate/calendar', icon: CalendarDays },
  { name: tx("Việc đã lưu"), path: '/candidate/saved-jobs', icon: Heart },
];

export const EMPLOYER_NAV = [
  {
    label: tx("Tuyển dụng"),
    items: [
      { name: tx("Tổng quan"), path: '/employer/dashboard', icon: LayoutDashboard },
      { name: tx("Tin tuyển dụng"), path: '/employer/jobs', icon: Briefcase },
      { name: tx("Đăng tin mới"), path: '/employer/jobs/create', icon: PlusCircle },
      { name: tx("Hồ sơ ứng tuyển"), path: '/employer/applications', icon: Users },
      { name: tx("Lịch"), path: '/employer/calendar', icon: CalendarDays },
      { name: tx("Tìm ứng viên"), path: '/employer/candidates/search', icon: UserSearch },
    ],
  },
  {
    label: tx("Doanh nghiệp"),
    items: [
      { name: tx("Hồ sơ công ty"), path: '/employer/profile', icon: Building2 },
      { name: tx("Gói dịch vụ"), path: '/employer/plan', icon: Crown },
      { name: tx("Cài đặt"), path: '/employer/settings', icon: Settings },
    ],
  },
];

export const ADMIN_NAV = [
  {
    label: tx("Tổng quan"),
    items: [{ name: tx("Bảng điều khiển"), path: '/admin/dashboard', icon: LayoutDashboard }],
  },
  {
    label: tx("Kiểm duyệt"),
    items: [
      { name: tx("Doanh nghiệp"), path: '/admin/company-moderation', icon: ShieldCheck },
      { name: tx("Tin tuyển dụng"), path: '/admin/jobs-moderation', icon: FileCheck2 },
      { name: tx("Kỹ năng & ngôn ngữ"), path: '/admin/suggestions', icon: BadgeCheck },
    ],
  },
  {
    label: tx("Quản trị"),
    items: [
      { name: tx("Tài khoản"), path: '/admin/users', icon: Users },
      { name: tx("Danh mục"), path: '/admin/categories', icon: Tags },
      { name: tx("Báo cáo & thống kê"), path: '/admin/reports', icon: BarChart3 },
    ],
  },
];

export const ROLE_HOME = {
  CANDIDATE: '/candidate/dashboard',
  EMPLOYER: '/employer/dashboard',
  ADMIN: '/admin/dashboard',
};

export const ROLE_LABEL = {
  CANDIDATE: tx("Ứng viên"),
  EMPLOYER: tx("Nhà tuyển dụng"),
  ADMIN: tx("Quản trị viên"),
};

/** Trả về path của mục đang active theo tiền tố dài nhất (vd /employer/jobs/edit/3 → /employer/jobs). */
export function findActivePath(pathname, paths) {
  let best = null;
  for (const p of paths) {
    if (pathname === p || pathname.startsWith(p + '/')) {
      if (!best || p.length > best.length) best = p;
    }
  }
  return best;
}
