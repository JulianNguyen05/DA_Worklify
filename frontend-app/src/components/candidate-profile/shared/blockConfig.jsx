// src/components/candidate-profile/shared/blockConfig.jsx
// Cấu hình chung cho 12 loại mục trên trang hồ sơ ứng viên — PHẢI khớp enum BlockType
// bên backend (domain.candidate.model.BlockType). Dùng bởi ProfileView (xem) và ProfileEditor (sửa).

import {
  User, Image as ImageIcon, Link2, Briefcase, GraduationCap, Sparkles,
  FolderKanban, BadgeCheck, Trophy, Users, Languages, Heart,
} from 'lucide-react';
import { tx } from "@/i18n";

export const BLOCK_META = {
  PERSONAL_INFO: { label: tx("Thông tin cá nhân"), repeatable: false, dataKey: null },
  AVATAR: { label: tx("Ảnh đại diện"), repeatable: false, dataKey: null },
  SOCIAL_LINKS: { label: tx("Liên kết mạng xã hội"), repeatable: false, dataKey: null },
  EXPERIENCE: { label: tx("Kinh nghiệm làm việc"), repeatable: true, dataKey: 'experiences' },
  EDUCATION: { label: tx("Học vấn"), repeatable: true, dataKey: 'educations' },
  SKILL: { label: tx("Kỹ năng"), repeatable: true, dataKey: 'skills' },
  PROJECT: { label: tx("Dự án"), repeatable: true, dataKey: 'projects' },
  CERTIFICATION: { label: tx("Chứng chỉ"), repeatable: true, dataKey: 'certifications' },
  AWARD: { label: tx("Giải thưởng"), repeatable: true, dataKey: 'awards' },
  ACTIVITY: { label: tx("Hoạt động"), repeatable: true, dataKey: 'activities' },
  LANGUAGE: { label: tx("Ngôn ngữ"), repeatable: true, dataKey: 'languages' },
  HOBBY: { label: tx("Sở thích"), repeatable: true, dataKey: 'hobbies' },
};

export const BLOCK_ICON = {
  PERSONAL_INFO: User, AVATAR: ImageIcon, SOCIAL_LINKS: Link2,
  EXPERIENCE: Briefcase, EDUCATION: GraduationCap, SKILL: Sparkles,
  PROJECT: FolderKanban, CERTIFICATION: BadgeCheck, AWARD: Trophy,
  ACTIVITY: Users, LANGUAGE: Languages, HOBBY: Heart,
};
