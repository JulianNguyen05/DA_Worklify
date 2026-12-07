import { tx } from "@/i18n";
// src/components/candidate-profile/blockFormConfig.js
// ════════════════════════════════════════════════════════════════════════════
// Định nghĩa field cho 7 block danh sách "đơn giản" (không cần dropdown danh mục
// dùng chung) — SKILL và LANGUAGE có config riêng vì cần ReferenceValueAutocomplete.
// service: hậu tố method trong candidateService (createXxx/updateXxx/deleteXxx)
// ════════════════════════════════════════════════════════════════════════════

export const BLOCK_FORM_CONFIGS = {
  EXPERIENCE: {
    label: tx("Kinh nghiệm làm việc"),
    titleField: 'companyName',
    subtitleField: 'position',
    service: 'Experience',
    emptyItem: { companyName: '', position: '', employmentType: '', location: '', startDate: '', endDate: '', isCurrent: false, description: '' },
    fields: [
      { name: 'companyName', label: tx("Công ty"), type: 'text', required: true },
      { name: 'position', label: tx("Vị trí"), type: 'text' },
      { name: 'employmentType', label: tx("Hình thức"), type: 'select', options: [
        { value: '', label: tx("— Chọn —") },
        { value: 'FULL_TIME', label: tx("Toàn thời gian") },
        { value: 'PART_TIME', label: tx("Bán thời gian") },
        { value: 'INTERNSHIP', label: tx("Thực tập") },
        { value: 'FREELANCE', label: 'Freelance' },
      ] },
      { name: 'location', label: tx("Địa điểm"), type: 'text' },
      { name: 'startDate', label: tx("Bắt đầu"), type: 'date' },
      { name: 'endDate', label: tx("Kết thúc"), type: 'date' },
      { name: 'isCurrent', label: tx("Hiện đang làm việc tại đây"), type: 'checkbox' },
      { name: 'description', label: tx("Mô tả"), type: 'textarea' },
    ],
  },

  EDUCATION: {
    label: tx("Học vấn"),
    titleField: 'schoolName',
    subtitleField: 'major',
    service: 'Education',
    emptyItem: { schoolName: '', major: '', degree: '', startDate: '', endDate: '', isCurrent: false, gpa: '', description: '' },
    fields: [
      { name: 'schoolName', label: tx("Trường học"), type: 'text', required: true },
      { name: 'major', label: tx("Chuyên ngành"), type: 'text' },
      { name: 'degree', label: tx("Bằng cấp"), type: 'select', options: [
        { value: '', label: tx("— Chọn —") },
        { value: "Trung cấp", label: tx("Trung cấp") },
        { value: "Cao đẳng", label: tx("Cao đẳng") },
        { value: "Đại học", label: tx("Đại học") },
        { value: "Thạc sĩ", label: tx("Thạc sĩ") },
        { value: "Tiến sĩ", label: tx("Tiến sĩ") },
      ] },
      { name: 'startDate', label: tx("Bắt đầu"), type: 'date' },
      { name: 'endDate', label: tx("Kết thúc"), type: 'date' },
      { name: 'isCurrent', label: tx("Đang học tại đây"), type: 'checkbox' },
      { name: 'gpa', label: 'GPA', type: 'number', step: '0.01' },
      { name: 'description', label: tx("Mô tả"), type: 'textarea' },
    ],
  },

  PROJECT: {
    label: tx("Dự án"),
    titleField: 'projectName',
    subtitleField: 'role',
    service: 'Project',
    emptyItem: { projectName: '', role: '', techStack: '', projectUrl: '', startDate: '', endDate: '', isCurrent: false, description: '' },
    fields: [
      { name: 'projectName', label: tx("Tên dự án"), type: 'text', required: true },
      { name: 'role', label: tx("Vai trò"), type: 'text' },
      { name: 'techStack', label: tx("Công nghệ sử dụng"), type: 'text', placeholder: 'React, Spring Boot, MySQL...' },
      { name: 'projectUrl', label: tx("Link dự án"), type: 'text' },
      { name: 'startDate', label: tx("Bắt đầu"), type: 'date' },
      { name: 'endDate', label: tx("Kết thúc"), type: 'date' },
      { name: 'isCurrent', label: tx("Đang thực hiện"), type: 'checkbox' },
      { name: 'description', label: tx("Mô tả"), type: 'textarea' },
    ],
  },

  CERTIFICATION: {
    label: tx("Chứng chỉ"),
    titleField: 'name',
    subtitleField: 'issuingOrg',
    service: 'Certification',
    emptyItem: { name: '', issuingOrg: '', issueDate: '', expiryDate: '', credentialId: '', credentialUrl: '' },
    fields: [
      { name: 'name', label: tx("Tên chứng chỉ"), type: 'text', required: true },
      { name: 'issuingOrg', label: tx("Tổ chức cấp"), type: 'text' },
      { name: 'issueDate', label: tx("Ngày cấp"), type: 'date' },
      { name: 'expiryDate', label: tx("Ngày hết hạn"), type: 'date' },
      { name: 'credentialId', label: tx("Mã chứng chỉ"), type: 'text' },
      { name: 'credentialUrl', label: tx("Link xác thực"), type: 'text' },
    ],
  },

  AWARD: {
    label: tx("Giải thưởng"),
    titleField: 'title',
    subtitleField: 'issuer',
    service: 'Award',
    emptyItem: { title: '', issuer: '', awardedDate: '', description: '' },
    fields: [
      { name: 'title', label: tx("Tên giải thưởng"), type: 'text', required: true },
      { name: 'issuer', label: tx("Đơn vị trao"), type: 'text' },
      { name: 'awardedDate', label: tx("Ngày nhận"), type: 'date' },
      { name: 'description', label: tx("Mô tả"), type: 'textarea' },
    ],
  },

  ACTIVITY: {
    label: tx("Hoạt động"),
    titleField: 'organization',
    subtitleField: 'role',
    service: 'Activity',
    emptyItem: { organization: '', role: '', startDate: '', endDate: '', isCurrent: false, description: '' },
    fields: [
      { name: 'organization', label: tx("Tổ chức"), type: 'text', required: true },
      { name: 'role', label: tx("Vai trò"), type: 'text' },
      { name: 'startDate', label: tx("Bắt đầu"), type: 'date' },
      { name: 'endDate', label: tx("Kết thúc"), type: 'date' },
      { name: 'isCurrent', label: tx("Đang tham gia"), type: 'checkbox' },
      { name: 'description', label: tx("Mô tả"), type: 'textarea' },
    ],
  },

  HOBBY: {
    label: tx("Sở thích"),
    titleField: 'name',
    subtitleField: null,
    service: 'Hobby',
    emptyItem: { name: '' },
    fields: [
      { name: 'name', label: tx("Tên sở thích"), type: 'text', required: true, placeholder: tx("VD: Đọc sách, Chơi bóng đá...") },
    ],
  },
};
