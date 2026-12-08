import axiosClient from '../../services/axiosClient';

const adminService = {
  // Lấy thống kê tổng quan cho Dashboard
  getDashboardStats: async () => {
    const response = await axiosClient.get('/admin/dashboard');
    return response.data;
  },

  // Kiểm duyệt tin tuyển dụng
  moderateJob: async (jobId, action, reason = '') => {
    const response = await axiosClient.patch(`/admin/jobs/${jobId}/moderate`, {
      action: action,
      reason: reason
    });
    return response.data;
  },

  // Khóa tài khoản người dùng
  unbanUser: async (userId) => {
    const response = await axiosClient.patch(`/admin/users/${userId}/unban`);
    return response.data;
  },

  banUser: async (userId) => {
    const response = await axiosClient.patch(`/admin/users/${userId}/ban`);
    return response.data;
  },

  // --- Các hàm lấy danh sách ---
  getUsers: async (page = 0, size = 10) => {
    const response = await axiosClient.get(`/admin/users?page=${page}&size=${size}`);
    return response.data;
  },

  // Lấy danh sách doanh nghiệp chờ duyệt
  getPendingCompanies: async () => {
    const response = await axiosClient.get('/admin/companies/pending');
    return response.data;
  },

  // Duyệt hoặc từ chối doanh nghiệp
  moderateCompany: async (companyId, action, reason = '') => {
    const response = await axiosClient.patch(`/admin/companies/${companyId}/moderate`, {
      action: action, // 'APPROVED' hoặc 'REJECTED'
      reason: reason
    });
    return response.data;
  },

  // Lấy danh sách tin chờ duyệt
  getPendingJobs: async () => {
    const response = await axiosClient.get(`/admin/jobs/pending`);
    return response.data;
  },

  // Danh sách theo trạng thái (tab lịch sử): PENDING | APPROVED | REJECTED
  getCompanies: async (status = 'PENDING') => {
    const response = await axiosClient.get('/admin/companies', { params: { status } });
    return response.data;
  },

  // PENDING | ACTIVE | REJECTED | CLOSED
  getJobs: async (status = 'PENDING') => {
    const response = await axiosClient.get('/admin/jobs', { params: { status } });
    return response.data;
  },

  // ==========================================
  // DANH MỤC KỸ NĂNG / NGÔN NGỮ (type: 'SKILL' | 'LANGUAGE')
  // ==========================================
  getReferenceValues: async (type, keyword = '') => {
    const response = await axiosClient.get('/admin/reference-values', { params: { type, keyword } });
    return response.data;
  },

  createReferenceValue: async (type, name) => {
    const response = await axiosClient.post('/admin/reference-values', { type, name });
    return response.data;
  },

  renameReferenceValue: async (id, name) => {
    const response = await axiosClient.put(`/admin/reference-values/${id}`, { name });
    return response.data;
  },

  deleteReferenceValue: async (id) => {
    const response = await axiosClient.delete(`/admin/reference-values/${id}`);
    return response.data;
  },

  // ==========================================
  // DUYỆT ĐỀ XUẤT SKILL/LANGUAGE (ReferenceValueSuggestion)
  // ==========================================

  // status: 'PENDING' | 'APPROVED' | 'REJECTED' | undefined (undefined -> BE mặc định PENDING)
  getSuggestions: async (status) => {
    const response = await axiosClient.get('/admin/suggestions', {
      params: status ? { status } : {},
    });
    return response.data;
  },

  approveSuggestion: async (suggestionId) => {
    const response = await axiosClient.patch(`/admin/suggestions/${suggestionId}/approve`);
    return response.data;
  },

  rejectSuggestion: async (suggestionId, reviewNote = '') => {
    const response = await axiosClient.patch(`/admin/suggestions/${suggestionId}/reject`, { reviewNote });
    return response.data;
  },
};

export default adminService;