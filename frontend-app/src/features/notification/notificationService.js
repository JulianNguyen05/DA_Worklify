import axiosClient from '@/services/axiosClient';

/** Chuông thông báo; backend lấy người dùng từ token. */
const notificationService = {
  list: async (page = 0, size = 10) => {
    const response = await axiosClient.get('/notifications', { params: { page, size } });
    return response.data;
  },
  unreadCount: async () => {
    const response = await axiosClient.get('/notifications/unread-count');
    return response.data;
  },
  markRead: async (id) => {
    const response = await axiosClient.patch(`/notifications/${id}/read`);
    return response.data;
  },
  markAllRead: async () => {
    const response = await axiosClient.patch('/notifications/read-all');
    return response.data;
  },
};

export default notificationService;
