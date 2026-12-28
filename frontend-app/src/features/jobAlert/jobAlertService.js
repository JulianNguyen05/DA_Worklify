import axiosClient from '@/services/axiosClient';

/** Báo việc hợp: tin mới được AI chấm khớp với hồ sơ của ứng viên đang đăng nhập. */
const jobAlertService = {
  getAlerts: async (size = 5) => (await axiosClient.get('/job-alerts', { params: { size } })).data,
  getSettings: async () => (await axiosClient.get('/job-alerts/settings')).data,
  updateSettings: async (settings) => (await axiosClient.put('/job-alerts/settings', settings)).data,
};

export default jobAlertService;
