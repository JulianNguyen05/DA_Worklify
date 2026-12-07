import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Lock } from 'lucide-react';
import Input from '../../../components/common/Input';
import Button from '../../../components/common/Button';
import Toast from '../../../components/common/Toast';
import authService from '../../../features/auth/authService';
import { tx } from "@/i18n";

/**
 * Trang mở từ link trong email quên mật khẩu: /auth/reset-password?token=...
 * Token dùng một lần, hết hạn sau 30 phút (backend kiểm tra).
 */
const ResetPasswordPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [form, setForm] = useState({ newPassword: '', confirmPassword: '' });
  const [isLoading, setIsLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [toast, setToast] = useState(null);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.newPassword !== form.confirmPassword) {
      setToast({ type: 'error', message: tx("Mật khẩu xác nhận không khớp.") });
      return;
    }
    setIsLoading(true);
    setToast(null);
    try {
      const res = await authService.resetPassword(token, form.newPassword);
      setDone(true);
      setToast({ type: 'success', message: res?.message || tx("Đặt lại mật khẩu thành công.") });
      setTimeout(() => navigate('/auth/login'), 2500);
    } catch (err) {
      setToast({
        type: 'error',
        message: err?.response?.data?.message || tx("Không đặt lại được mật khẩu, vui lòng thử lại."),
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full space-y-6 animate-fade-in">
      <div className="space-y-2">
        <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">{tx("Đặt mật khẩu mới")}</h2>
        <p className="text-sm text-slate-500">{tx("Nhập mật khẩu mới cho tài khoản Worklify của bạn.")}</p>
      </div>

      {toast && <Toast type={toast.type} message={toast.message} onClose={() => setToast(null)} />}

      {!token ? (
        <Toast
          type="error"
          message={tx("Liên kết không hợp lệ. Hãy mở đúng liên kết trong email, hoặc yêu cầu liên kết mới.")}
        />
      ) : (
        !done && (
          <form onSubmit={handleSubmit} className="space-y-5">
            <Input
              label={tx("Mật khẩu mới")} icon={Lock} type="password" name="newPassword"
              value={form.newPassword} onChange={handleChange} minLength={6} required autoFocus
            />
            <Input
              label={tx("Xác nhận mật khẩu mới")} icon={Lock} type="password" name="confirmPassword"
              value={form.confirmPassword} onChange={handleChange} minLength={6} required
            />
            <Button type="submit" size="lg" isLoading={isLoading} className="w-full">
              {isLoading ? tx("Đang lưu...") : tx("Lưu mật khẩu mới")}
            </Button>
          </form>
        )
      )}

      <div className="pt-5 border-t border-slate-100 flex justify-between text-sm">
        <Link to="/auth/forgot-password" className="font-semibold text-brand-600 hover:text-brand-700 no-underline">
          {tx("Yêu cầu liên kết mới")}
        </Link>
        <Link to="/auth/login" className="font-semibold text-brand-600 hover:text-brand-700 no-underline">
          {tx("Về trang đăng nhập")}
        </Link>
      </div>
    </div>
  );
};

export default ResetPasswordPage;
