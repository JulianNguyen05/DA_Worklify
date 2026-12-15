import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import Input from '../../../components/common/Input';
import Button from '../../../components/common/Button';
import Toast from '../../../components/common/Toast';
import { Mail, Lock, ArrowRight, ShieldCheck, ArrowLeft } from 'lucide-react';
import authService from '../../../features/auth/authService';
import { tx } from "@/i18n";

const dashboardOf = (role) => {
  if (role === 'CANDIDATE') return '/candidate/dashboard';
  if (role === 'EMPLOYER') return '/employer/dashboard';
  if (role === 'ADMIN') return '/admin/dashboard';
  return '/';
};

const errorMessageOf = (err, fallback) => {
  if (err.response && err.response.data) {
    const data = err.response.data;
    if (data.message) return data.message;
    if (typeof data === 'string') return data;
  } else if (err.message === 'Network Error') {
    return tx("Không thể kết nối đến máy chủ. Vui lòng kiểm tra mạng hoặc Backend!");
  }
  return fallback;
};

const LoginPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [isLoading, setIsLoading] = useState(false);
  const [toast, setToast] = useState({ show: false, message: '', type: 'info' });
  // Bước 2 khi tài khoản bật xác thực 2 lớp: { token, hint } từ backend, mã 6 số người dùng nhập
  const [mfa, setMfa] = useState(null);
  const [mfaCode, setMfaCode] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const closeToast = () => setToast({ show: false, message: '', type: 'info' });

  const finishLogin = (role) => {
    setToast({ show: true, message: tx("Đăng nhập thành công! Đang chuyển hướng..."), type: 'success' });
    // Bị RequireRole chuyển tới đây thì quay lại trang đang mở (chỉ đường dẫn nội bộ)
    const from = location.state?.from;
    const target = typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : dashboardOf(role);
    setTimeout(() => navigate(target), 1500);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    closeToast();

    try {
      // authService.login đã lưu phiên vào localStorage["user"] (khi không cần MFA).
      const response = await authService.login(formData);
      const data = response.data;

      if (data?.mfaRequired) {
        setMfa({ token: data.mfaToken, hint: data.mfaEmailHint });
        setMfaCode('');
        setIsLoading(false);
        return;
      }
      finishLogin(data.role);
    } catch (err) {
      console.error('Lỗi đăng nhập:', err);
      setToast({
        show: true,
        message: errorMessageOf(err, tx("Đăng nhập thất bại. Vui lòng kiểm tra lại email hoặc mật khẩu!")),
        type: 'error',
      });
      setIsLoading(false);
    }
  };

  const handleVerifyMfa = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    closeToast();
    try {
      const response = await authService.verifyMfa(mfa.token, mfaCode.trim());
      finishLogin(response.data.role);
    } catch (err) {
      const message = errorMessageOf(err, tx("Mã xác thực không đúng."));
      setToast({ show: true, message, type: 'error' });
      setIsLoading(false);
      // Hết hạn / sai quá nhiều lần: quay về bước nhập mật khẩu để nhận mã mới
      if (/đăng nhập lại/i.test(message)) setMfa(null);
    }
  };

  const toastBlock = toast.show && (
    <div className={toast.type === 'error' ? 'animate-shake' : ''}>
      <Toast type={toast.type} message={toast.message} onClose={closeToast} />
    </div>
  );

  if (mfa) {
    return (
      <div className="w-full space-y-6 animate-fade-in">
        <div className="space-y-2">
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-brand-600" />
            {tx("Xác thực 2 lớp")}
          </h2>
          <p className="text-sm text-slate-500">
            {tx("Chúng tôi vừa gửi mã 6 số tới")} <strong>{mfa.hint}</strong>{tx(". Mã có hiệu lực trong 5 phút.")}
          </p>
        </div>

        <form onSubmit={handleVerifyMfa} className="space-y-5">
          {toastBlock}
          <Input
            label={tx("Mã xác thực")}
            icon={ShieldCheck}
            name="code"
            value={mfaCode}
            onChange={(e) => setMfaCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            required
            placeholder="123456"
          />
          <Button type="submit" size="lg" isLoading={isLoading} disabled={mfaCode.length !== 6} className="w-full">
            {isLoading ? tx("Đang xác thực...") : tx("Xác nhận")}
            {!isLoading && <ArrowRight className="h-4 w-4" />}
          </Button>
        </form>

        <div className="border-t border-slate-100 pt-5 text-center text-sm text-slate-500">
          {tx("Không nhận được mã?")}{' '}
          <button
            type="button"
            onClick={() => { setMfa(null); closeToast(); }}
            className="inline-flex items-center gap-1 font-semibold text-brand-600 hover:text-brand-700"
          >
            <ArrowLeft className="h-4 w-4" />
            {tx("Đăng nhập lại để gửi mã mới")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6 animate-fade-in">
      {/* Form Header */}
      <div className="space-y-2">
        <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          {tx("Chào mừng trở lại")}
        </h2>
        <p className="text-sm text-slate-500">
          {tx("Đăng nhập vào Worklify để quản lý hành trình của bạn.")}
        </p>
      </div>

      {/* Form Handle */}
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Hệ thống thông báo Toast */}
        {toastBlock}

        {/* Các ô Input */}
        <div className="space-y-4">
          <Input
            label={tx("Địa chỉ Email")} icon={Mail}
            type="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            required
            placeholder="name@company.com"
          />
          <Input
            label={tx("Mật khẩu")} icon={Lock}
            type="password"
            name="password"
            value={formData.password}
            onChange={handleChange}
            required
            placeholder="••••••••"
          />
        </div>

        {/* Khôi phục mật khẩu */}
        <div className="flex items-center justify-end text-sm">
          <Link to="/auth/forgot-password" className="font-semibold text-brand-600 hover:text-brand-700 transition-colors no-underline">
            {tx("Quên mật khẩu?")}
          </Link>
        </div>

        {/* Nút Đăng nhập - Đồng bộ style với nút "Đăng ký miễn phí" trên Navbar */}
        <Button type="submit" size="lg" isLoading={isLoading} className="w-full">
          {isLoading ? tx("Đang xác thực...") : tx("Đăng nhập")}
          {!isLoading && <ArrowRight className="h-4 w-4" />}
        </Button>
      </form>

      {/* Chuyển hướng nhanh sang trang Đăng ký */}
      <div className="border-t border-slate-100 pt-5 text-center text-sm text-slate-500">
        {tx("Chưa có tài khoản?")}{' '}
        <Link to="/auth/register" className="font-semibold text-brand-600 hover:text-brand-700 transition-colors ml-1 no-underline">
          {tx("Đăng ký ngay")}
        </Link>
      </div>
    </div>
  );
};

export default LoginPage;
