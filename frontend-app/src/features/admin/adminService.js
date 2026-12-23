import axiosClient from '../../services/axiosClient';

const adminService = {
  // Lấy thống kê tổng quan cho Dashboard
  getDashboardStats: async () => {
    const response = await axiosClient.get('/admin/dashboard');
    return response.data;
  },

  // Kiểm duyệt tin tuyển dụng
  // contentVersion: bản đang xem trên màn hình; nhà tuyển dụng vừa sửa thì backend trả 409
  moderateJob: async (jobId, action, reason = '', contentVersion = null) => {
    const response = await axiosClient.patch(`/admin/jobs/${jobId}/moderate`, {
      action: action,
      reason: reason,
      contentVersion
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

  // Cấp gói Pro/Premium (ghi đè thời hạn, tính từ hôm nay) hoặc thu hồi (tier = "FREE")
  setUserPlan: async (userId, tier, months) => {
    const response = await axiosClient.put(`/admin/users/${userId}/plan`, { tier, months });
    return response.data;
  },

  // --- Các hàm lấy danh sách ---
  // Lọc, tìm và phân trang ở server (role = null/"ALL" là tất cả)
  getUsers: async (page = 0, size = 10, { keyword, role } = {}) => {
    const response = await axiosClient.get(`/admin/users`, {
      params: { page, size, keyword: keyword?.trim() || undefined, role: role && role !== "ALL" ? role : undefined },
    });
    return response.data;
  },

  // Duyệt hoặc từ chối doanh nghiệp
  moderateCompany: async (companyId, action, reason = '', contentVersion = null) => {
    const response = await axiosClient.patch(`/admin/companies/${companyId}/moderate`, {
      action: action, // 'APPROVED' hoặc 'REJECTED'
      reason: reason,
      contentVersion
    });
    return response.data;
  },

  // Danh sách theo trạng thái (tab lịch sử): PENDING | APPROVED | REJECTED
  // Trả về trang: { content, totalPages, totalElements, pageNumber, pageSize }; page bắt đầu từ 0
  getCompanies: async (status = 'PENDING', page = 0, size = 10) => {
    const response = await axiosClient.get('/admin/companies', { params: { status, page, size } });
    return response.data;
  },

  // Báo cáo theo khoảng ngày: type = USERS | JOBS | APPLICATIONS, from/to dạng yyyy-MM-dd
  getReport: async (type, from, to) => {
    const response = await axiosClient.get('/admin/reports', { params: { type, from, to } });
    return response.data;
  },

  getReportOverview: async (from, to) => {
    const response = await axiosClient.get('/admin/reports/overview', { params: { from, to } });
    return response.data;
  },

  // PENDING | ACTIVE | REJECTED | CLOSED
  getJobs: async (status = 'PENDING', page = 0, size = 10) => {
    const response = await axiosClient.get('/admin/jobs', { params: { status, page, size } });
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
  getSuggestions: async (status, page = 0, size = 10) => {
    const response = await axiosClient.get('/admin/suggestions', {
      params: { ...(status ? { status } : {}), page, size },
    });
    return response.data;
  },

  approveSuggestion: async (suggestionId) => {
    const response = await axiosClient.patch(`/admin/suggestions/${suggestionId}/approve`);
    return response.data;
  },

  // replaceWithId: chỉ dùng cho kỹ năng ứng viên đã tự thêm — chuyển các hồ sơ đang dùng sang kỹ năng này
  rejectSuggestion: async (suggestionId, reviewNote = '', replaceWithId = null) => {
    const response = await axiosClient.patch(`/admin/suggestions/${suggestionId}/reject`, { reviewNote, replaceWithId });
    return response.data;
  },
};

export default adminService;