import { getAccessToken, clearSession } from '@/features/auth/session';
import axios from 'axios';
import { showUpgradePrompt } from '../features/subscription/upgradePrompt';

// Khởi tạo instance của axios
const axiosClient = axios.create({
  // Đã có sẵn /api/v1 ở đây, nên các service bên dưới chỉ cần gọi /auth/...
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor cho Request: Gắn JWT Token vào trước khi gửi đi
// File: axiosClient.js
axiosClient.interceptors.request.use(
  (config) => {
    // Token lấy từ phiên duy nhất ở localStorage['user'] (features/auth/session.js)
    const token = getAccessToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Interceptor cho Response: Xử lý dữ liệu trả về và bắt lỗi
axiosClient.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    // Xử lý lỗi phổ biến (Token hết hạn, chưa xác thực)
    // Chỉ coi là "hết phiên" khi request có gửi token (khách chưa đăng nhập gọi API riêng thì không đá về login)
    const sentToken = Boolean(error.config?.headers?.Authorization);
    if (error.response && error.response.status === 401 && sentToken) {
      console.warn("Token hết hạn hoặc chưa xác thực (401). Đang chuyển hướng...");
      // Xóa thông tin phiên làm việc
      clearSession();

      // Chuyển hướng về trang Login
      if (window.location.pathname !== '/auth/login') {
        window.location.href = '/auth/login';
      }
    }
    // 402: vượt hạn mức / tính năng của gói → gợi ý nâng cấp (trang gọi API vẫn tự hiện lỗi của nó)
    if (error.response?.status === 402) {
      showUpgradePrompt(error.response.data?.message || '');
    }
    return Promise.reject(error);
  }
);

export default axiosClient;