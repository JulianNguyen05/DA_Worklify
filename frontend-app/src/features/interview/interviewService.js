import axiosClient from '../../services/axiosClient';

// Cả hai hàm trả về đơn ứng tuyển đã cập nhật (có `interview`)
const interviewService = {
  // Nhà tuyển dụng đặt lịch lần đầu hoặc sửa lịch đã gửi
  schedule: async (companyId, applicationId, data) => {
    const response = await axiosClient.put(`/applications/employers/${companyId}/${applicationId}/interview`, data);
    return response.data;
  },

  // Ứng viên trả lời: action = CONFIRM | REQUEST_CHANGE; revision là bản lịch đang hiển thị
  respond: async (applicationId, { action, revision, message }) => {
    const response = await axiosClient.post(`/applications/${applicationId}/interview/response`, { action, revision, message });
    return response.data;
  },
};

export default interviewService;
