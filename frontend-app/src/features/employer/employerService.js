import axiosClient from '../../services/axiosClient';

const employerService = {
  // --- Hồ sơ Doanh nghiệp ---
  // Sử dụng đường dẫn tương đối so với baseURL (/api/v1)
  getCompanyProfile: async (userId) => {
    const response = await axiosClient.get(`/employers/${userId}/profile`);
    return response.data;
  },
  createProfile: async (userId, profileData) => {
    const response = await axiosClient.post(`/employers/${userId}/profile`, profileData);
    return response.data;
  },
  updateProfile: async (userId, profileData) => {
    const response = await axiosClient.put(`/employers/${userId}/profile`, profileData);
    return response.data;
  },
  uploadLogo: async (userId, file) => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await axiosClient.post(`/employers/${userId}/logo`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return response.data;
  },

  // --- Tin tuyển dụng ---
  createJobPosting: async (companyId, jobData) => {
    // Sửa: loại bỏ /api/v1/ dư thừa
    const response = await axiosClient.post(`/jobs/employers/${companyId}`, jobData);
    return response.data;
  },

  /** Đọc JD có sẵn (chữ hoặc file Word/PDF/ảnh) để điền sẵn form đăng tin, không lưu gì. */
  importJd: async ({ text, file }) => {
    const formData = new FormData();
    if (file) formData.append('file', file);
    else formData.append('text', text);
    const response = await axiosClient.post('/jobs/import-jd', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  // --- Quản lý Ứng viên & AI ---
  getApplicationsForJob: async (jobId, page = 0, size = 10) => {
    // Sửa: loại bỏ /api/v1/ dư thừa
    const response = await axiosClient.get(`/applications/jobs/${jobId}/review-board?page=${page}&size=${size}`);
    return response.data;
  },
  // note: lời nhắn gửi ứng viên (không bắt buộc), được lưu và gửi kèm email báo trạng thái
  updateApplicationStatus: async (companyId, applicationId, status, note) => {
    const response = await axiosClient.patch(`/applications/employers/${companyId}/${applicationId}/status`, {
      status,
      note: note?.trim() ? note.trim() : null,
    });
    return response.data;
  },

  getMyJobs: async (companyId, page = 0, size = 10) => {
    // URL đã được đồng bộ với JobController
    const response = await axiosClient.get(`/jobs/employers/${companyId}?page=${page}&size=${size}`);
    return response.data;
  },

  // 1. Lấy chi tiết tin tuyển dụng đổ lên form sửa (Khớp với GET /api/v1/jobs/{jobId})
  getJobDetail: async (jobId) => {
    const response = await axiosClient.get(`/jobs/${jobId}`);
    return response.data;
  },

  // Đóng tin tuyển dụng (ngừng nhận hồ sơ)
  closeJob: async (companyId, jobId) => {
    const response = await axiosClient.patch(`/jobs/employers/${companyId}/${jobId}/close`);
    return response.data;
  },

  // Gia hạn nộp hồ sơ cho tin đã duyệt (không phải duyệt lại). expiresAt: "YYYY-MM-DDTHH:mm:ss"
  extendJobDeadline: async (companyId, jobId, expiresAt) => {
    const response = await axiosClient.patch(`/jobs/employers/${companyId}/${jobId}/extend`, { expiresAt });
    return response.data;
  },

  // Mở lại tin đã đóng với hạn nộp mới (tin đã từng được duyệt thì hiện ngay, không thì chờ duyệt)
  reopenJob: async (companyId, jobId, expiresAt) => {
    const response = await axiosClient.patch(`/jobs/employers/${companyId}/${jobId}/reopen`, { expiresAt });
    return response.data;
  },

  // 2. Gửi dữ liệu cập nhật lên Backend (Khớp với PUT /api/v1/jobs/{jobId})
  updateJobPosting: async (companyId, jobId, jobData) => {
    const response = await axiosClient.put(`/jobs/employers/${companyId}/${jobId}`, jobData);
    return response.data;
  },

  // File: frontend-app/src/features/employer/employerService.js
  // Công ty đã duyệt, lọc theo tên; "đã thích" tính theo người đăng nhập (token)
  getAllCompanies: async (page = 0, size = 5, keyword = '') => {
    const response = await axiosClient.get('/employers', {
      params: { page, size, ...(keyword ? { keyword } : {}) },
    });
    return response.data;
  },

  // API Like công ty
  // Thích / bỏ thích công ty (người đang đăng nhập)
  likeCompany: async (companyId) => {
    const response = await axiosClient.post(`/employers/${companyId}/like`);
    return response.data;
  },

  getApplicationById: async (applicationId) => {
    const response = await axiosClient.get(`/applications/${applicationId}`);
    return response.data;
  },

  // --- Tìm kiếm ứng viên ---
  searchCandidates: async (keyword, page = 0, size = 10) => {
    // Tìm ứng viên (gói Premium), phân trang ở server
    const response = await axiosClient.get(`/candidates/search`, {
      params: { keyword, page, size }
    });
    return response.data;
  },

  // --- Tổng quan (số tin, số đơn theo trạng thái, đơn mới nhất) của NTD đang đăng nhập ---
  getDashboard: async (recent = 6) => {
    const response = await axiosClient.get('/applications/employers/me/dashboard', { params: { recent } });
    return response.data;
  },

  // --- Xem hồ sơ ứng viên (cho search) ---
  getCandidateFullProfile: async (userId) => {
    const response = await axiosClient.get(`/candidates/${userId}/profile/full`);
    return response.data;
  },
};

export default employerService;