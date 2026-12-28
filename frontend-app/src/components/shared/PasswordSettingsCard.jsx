import React, { useState } from 'react';
import { KeyRound } from 'lucide-react';
import Input from '@/components/common/Input';
import Button from '@/components/common/Button';
import Toast from '@/components/common/Toast';
import authService from '@/features/auth/authService';
import { tx } from '@/i18n';

const EMPTY = { currentPassword: '', newPassword: '', confirmPassword: '' };

/** Đổi mật khẩu ở trang Cài đặt (ứng viên và nhà tuyển dụng). Đổi xong các phiên đăng nhập khác bị đăng xuất. */
export default function PasswordSettingsCard() {
  const [form, setForm] = useState(EMPTY);
  const [status, setStatus] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const field = (name, autoComplete) => ({
    name, type: 'password', required: true, autoComplete, value: form[name],
    onChange: (e) => setForm((f) => ({ ...f, [name]: e.target.value })),
  });

  const submit = async (e) => {
    e.preventDefault();
    if (form.newPassword !== form.confirmPassword) {
      setStatus({ type: 'error', message: tx("Mật khẩu xác nhận không khớp!") });
      return;
    }
    const userId = authService.getCurrentUser()?.userId;
    if (!userId) {
      setStatus({ type: 'error', message: tx("Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.") });
      return;
    }
    setIsLoading(true);
    setStatus(null);
    try {
      await authService.changePassword(userId, { oldPassword: form.currentPassword, newPassword: form.newPassword });
      setStatus({ type: 'success', message: tx("Đổi mật khẩu thành công!") });
      setForm(EMPTY);
    } catch (err) {
      setStatus({ type: 'error', message: err?.response?.data?.message || tx("Đã xảy ra lỗi khi đổi mật khẩu.") });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="card space-y-4 p-6">
      <h3 className="flex items-center gap-2 text-lg font-semibold text-slate-800">
        <KeyRound className="h-5 w-5 text-brand-600" /> {tx("Đổi mật khẩu")}
      </h3>
      {status && <Toast type={status.type} message={status.message} onClose={() => setStatus(null)} />}
      <form onSubmit={submit} className="space-y-4">
        <Input label={tx("Mật khẩu hiện tại")} {...field('currentPassword', 'current-password')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={tx("Mật khẩu mới")} minLength={8} {...field('newPassword', 'new-password')} />
          <Input label={tx("Xác nhận mật khẩu mới")} minLength={8} {...field('confirmPassword', 'new-password')} />
        </div>
        <Button type="submit" isLoading={isLoading}>{tx("Cập nhật mật khẩu")}</Button>
      </form>
    </div>
  );
}
