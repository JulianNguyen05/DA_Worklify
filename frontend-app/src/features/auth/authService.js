import axiosClient from '../../services/axiosClient';
import { saveSession, updateSession, clearSession, getSession } from './session';

const authService = {
  register: async (userData) => {
    // Gọi API: http://localhost:8080/api/v1/auth/register
    const response = await axiosClient.post('/auth/register', userData);
    return response.data;
  },

  login: async (credentials) => {
    // Gọi API: http://localhost:8080/api/v1/auth/login
    const response = await axiosClient.post('/auth/login', credentials);

    // response.data là cục ApiResponse { code: 200, message: "...", data: { accessToken: "...", role: "..." } }
    const apiResponse = response.data;

    // Tài khoản bật MFA: data = { mfaRequired: true, mfaToken, mfaEmailHint }, chưa có accessToken.
    // Trang đăng nhập hỏi mã 6 số rồi gọi verifyMfa. Không MFA: lưu phiên ngay.
    saveSession(apiResponse.data);
    return apiResponse;
  },

  // Bước 2 khi đăng nhập tài khoản bật MFA: mã 6 số nhận qua email
  verifyMfa: async (mfaToken, code) => {
    const response = await axiosClient.post('/auth/login/mfa', { mfaToken, code });
    saveSession(response.data.data);
    return response.data;
  },

  // Đặt mật khẩu mới bằng token trong link email quên mật khẩu
  resetPassword: async (token, newPassword) => {
    const response = await axiosClient.post('/auth/reset-password', { token, newPassword });
    return response.data;
  },

  disableMfa: async (userId, password) => {
    const response = await axiosClient.post(`/auth/${userId}/mfa/disable`, { password });
    return response.data;
  },

  // Cập nhật trạng thái MFA trong phiên đang lưu (trang cài đặt đọc từ đây)
  setMfaEnabledInSession: (enabled) => {
    updateSession({ mfaEnabled: enabled });
  },

  logout: () => {
    clearSession();
  },

  getCurrentUser: () => getSession(),

  forgotPassword: async (email) => {
    // Gọi API: http://localhost:8080/api/v1/auth/forgot-password
    const response = await axiosClient.post('/auth/forgot-password', { email });
    return response.data;
  },

  changePassword: async (userId, passwordData) => {
    // Gọi API: PUT http://localhost:8080/api/v1/auth/{userId}/password
    const response = await axiosClient.put(`/auth/${userId}/password`, passwordData);
    // Backend thu hồi mọi token cũ khi đổi mật khẩu và trả phiên mới cho thiết bị này
    const fresh = response.data?.data;
    if (fresh?.accessToken) updateSession({ accessToken: fresh.accessToken });
    return response.data;
  },

  enableMfa: async (userId, password) => {
    // Gọi API: http://localhost:8080/api/v1/auth/{userId}/mfa/enable
    const response = await axiosClient.post(`/auth/${userId}/mfa/enable`, { password });
    return response.data;
  }
};

export default authService;