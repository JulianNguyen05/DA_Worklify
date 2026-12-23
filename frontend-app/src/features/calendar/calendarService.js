import axiosClient from '@/services/axiosClient';

/** Trang Lịch; backend lấy người dùng từ token. */
const calendarService = {
  // from, to: "yyyy-MM-dd", tính cả hai đầu, tối đa 62 ngày
  getEvents: async (from, to) => {
    const response = await axiosClient.get('/calendar', { params: { from, to } });
    return response.data;
  },
};

export default calendarService;
