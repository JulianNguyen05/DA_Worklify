import axiosClient from '../../services/axiosClient';
import { tx } from "@/i18n";

// Chấm điểm mức độ phù hợp CV–JD bằng AI (backend-ml qua backend-core).
// Người dùng được xác định từ JWT nên không cần truyền userId.
const matchingService = {
  // Ứng viên: mức độ phù hợp giữa hồ sơ online của mình và một tin tuyển dụng
  getMyMatchForJob: async (jobId) => {
    const response = await axiosClient.get(`/matching/jobs/${jobId}/me`);
    return response.data;
  },

  // Ứng viên: bản đồ kỹ năng — điểm hồ sơ với các tin đang mở, tách phần kỹ năng (tính tiếp ở skillMap.js)
  getMySkillMap: async () => {
    const response = await axiosClient.get('/matching/me/skill-map');
    return response.data;
  },

  // Nhà tuyển dụng: xếp hạng các hồ sơ ứng tuyển của một tin theo điểm phù hợp (điểm cao trước)
  rankApplicationsForJob: async (jobId) => {
    const response = await axiosClient.get(`/matching/jobs/${jobId}/applications`);
    return response.data;
  },

  // Ứng viên: agent AI gợi ý viết lại hồ sơ cho sát tin tuyển dụng (LLM chạy bằng CPU, có thể mất 1-2 phút)
  getAdviceForJob: async (jobId) => {
    const response = await axiosClient.post(`/matching/jobs/${jobId}/me/advice`);
    return response.data;
  },

  // Ứng viên: áp dụng một gợi ý vào hồ sơ online ({ sectionType, sectionId, text })
  applySuggestion: async (suggestion) => {
    const response = await axiosClient.post('/matching/me/suggestions/apply', suggestion);
    return response.data;
  },
};

// Lấy thông báo lỗi tiếng Việt từ ApiResponse của backend (503 khi dịch vụ AI tắt, 403 khi không có quyền...)
export const getMatchingErrorMessage = (error) =>
  error?.response?.data?.message || tx("Không chấm điểm được lúc này, vui lòng thử lại sau.");

export default matchingService;
