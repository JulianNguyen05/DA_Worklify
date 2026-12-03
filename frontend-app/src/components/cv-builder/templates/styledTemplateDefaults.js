// Chữ mờ (placeholder) dùng chung cho các mẫu tạo bằng createStyledTemplate
export const STYLED_PLACEHOLDERS = {
  personalInfo: { fullName: "HỌ VÀ TÊN", jobTitle: "Vị trí ứng tuyển" },
  contactInfo: { title: "Tiêu đề", value: "Nhập nội dung..." },
  sections: {
    contactInfo: "LIÊN HỆ",
    objective: "MỤC TIÊU NGHỀ NGHIỆP",
    skills: "KỸ NĂNG",
    hobbies: "SỞ THÍCH",
    experience: "KINH NGHIỆM LÀM VIỆC",
    education: "HỌC VẤN",
    activities: "HOẠT ĐỘNG",
    projects: "DỰ ÁN",
    certifications: "CHỨNG CHỈ",
    awards: "GIẢI THƯỞNG",
    references: "NGƯỜI THAM CHIẾU",
    customSection: "Thông tin thêm",
  },
};

export const STYLED_SECTION_ORDER = [
  "avatar", "contactInfo", "personalInfo", "objective", "education",
  "experience", "activities", "certifications", "awards", "skills",
  "references", "hobbies", "projects", "customSection",
];

export const emptyStyledData = (avatarUrl, contactLabels) => ({
  sectionTitles: {},
  avatar: { url: avatarUrl },
  personalInfo: { fullName: "", jobTitle: "" },
  contactInfo: contactLabels.map((label) => ({ label, value: "" })),
  objective: [], experience: [], education: [], activities: [],
  skills: [], hobbies: [], awards: [], certifications: [],
  projects: [], references: [],
});
