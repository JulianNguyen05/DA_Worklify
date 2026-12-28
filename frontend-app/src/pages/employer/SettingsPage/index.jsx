import React, { useState } from 'react';
import Input from '../../../components/common/Input';
import Button from '../../../components/common/Button';
import Toast from '../../../components/common/Toast';
import MfaSettingsCard from '../../../components/shared/MfaSettingsCard';
import LanguageSettingsCard from '../../../components/shared/LanguageSettingsCard';
import ThemeSettingsCard from '../../../components/shared/ThemeSettingsCard';
import authService from '../../../features/auth/authService';
import PageHeader from "@/components/common/PageHeader";
import { tx } from "@/i18n";

// Trước đây trang này chỉ giả lập (userId cố định = 2, API bị comment). Giờ gọi API thật:
// đổi mật khẩu (PUT /auth/{userId}/password) và bật/tắt xác thực 2 lớp qua MfaSettingsCard.
export default function SettingsPage() {
  const currentUser = authService.getCurrentUser();
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [statusMsg, setStatusMsg] = useState({ type: null, message: '' });
  const [isLoading, setIsLoading] = useState(false);

  const handlePasswordChange = (e) => {
    setPasswordForm({ ...passwordForm, [e.target.name]: e.target.value });
  };

  const submitPasswordChange = async (e) => {
    e.preventDefault();
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setStatusMsg({ type: 'error', message: tx("Mật khẩu xác nhận không khớp!") });
      return;
    }
    if (!currentUser?.userId) {
      setStatusMsg({ type: 'error', message: tx("Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.") });
      return;
    }

    setIsLoading(true);
    setStatusMsg({ type: null, message: '' });
    try {
      await authService.changePassword(currentUser.userId, {
        oldPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setStatusMsg({ type: 'success', message: tx("Đổi mật khẩu thành công!") });
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        message: err?.response?.data?.message || tx("Mật khẩu hiện tại không đúng hoặc có lỗi xảy ra."),
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title={tx("Cài đặt tài khoản")} description={tx("Mật khẩu, xác thực 2 lớp, ngôn ngữ và giao diện.")} />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Box Đổi mật khẩu */}
        <div className="card p-6">
          <h3 className="text-lg font-semibold text-slate-800 mb-4">{tx("Đổi mật khẩu")}</h3>
          {statusMsg.type && (
            <div className="mb-4">
              <Toast
                type={statusMsg.type}
                message={statusMsg.message}
                onClose={() => setStatusMsg({ type: null, message: '' })}
              />
            </div>
          )}
          <form onSubmit={submitPasswordChange} className="flex flex-col gap-4">
            <Input
              label={tx("Mật khẩu hiện tại")}
              type="password"
              name="currentPassword"
              value={passwordForm.currentPassword}
              onChange={handlePasswordChange}
              required
            />
            <Input
              label={tx("Mật khẩu mới")}
              type="password"
              name="newPassword"
              value={passwordForm.newPassword}
              onChange={handlePasswordChange}
              minLength={8}
              required
            />
            <Input
              label={tx("Xác nhận mật khẩu mới")}
              type="password"
              name="confirmPassword"
              value={passwordForm.confirmPassword}
              onChange={handlePasswordChange}
              minLength={8}
              required
            />
            <Button type="submit" isLoading={isLoading} className="mt-2">
              {tx("Cập nhật mật khẩu")}
            </Button>
          </form>
        </div>

        {/* Bảo mật 2 lớp: mã đăng nhập gửi qua email */}
        <MfaSettingsCard />

        {/* Ngôn ngữ giao diện */}
        <LanguageSettingsCard />

        {/* Giao diện sáng / tối */}
        <ThemeSettingsCard />
      </div>
    </div>
  );
}
