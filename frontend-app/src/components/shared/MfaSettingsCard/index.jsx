import React, { useState } from 'react';
import { ShieldCheck, ShieldOff } from 'lucide-react';
import Button from '../../common/Button';
import Input from '../../common/Input';
import Toast from '../../common/Toast';
import authService from '../../../features/auth/authService';
import { tx } from "@/i18n";

/**
 * Bật / tắt xác thực 2 lớp. Khi bật, mỗi lần đăng nhập (sau khi nhập đúng mật khẩu) hệ thống gửi
 * mã 6 số qua email; phải nhập mã mới vào được. Bật hay tắt đều phải nhập lại mật khẩu.
 * Trạng thái đọc từ phiên đăng nhập (AuthResponse.mfaEnabled).
 */
export default function MfaSettingsCard() {
  const currentUser = authService.getCurrentUser();
  const [enabled, setEnabled] = useState(Boolean(currentUser?.mfaEnabled));
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState(null);

  const errorMessage = (err, fallback) => err?.response?.data?.message || fallback;

  const handleEnable = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setStatus(null);
    try {
      const res = await authService.enableMfa(currentUser.userId, password);
      authService.setMfaEnabledInSession(true);
      setEnabled(true);
      setConfirming(false);
      setPassword('');
      setStatus({ type: 'success', message: res?.message || tx("Đã bật xác thực 2 lớp.") });
    } catch (err) {
      setStatus({ type: 'error', message: errorMessage(err, tx("Không bật được xác thực 2 lớp lúc này.")) });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDisable = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setStatus(null);
    try {
      await authService.disableMfa(currentUser.userId, password);
      authService.setMfaEnabledInSession(false);
      setEnabled(false);
      setConfirming(false);
      setPassword('');
      setStatus({ type: 'success', message: tx("Đã tắt xác thực 2 lớp.") });
    } catch (err) {
      setStatus({ type: 'error', message: errorMessage(err, tx("Không tắt được xác thực 2 lớp lúc này.")) });
    } finally {
      setIsLoading(false);
    }
  };

  if (!currentUser?.userId) return null;

  return (
    <div className="card p-6 space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-slate-800">{tx("Xác thực 2 lớp (MFA)")}</h3>
        <p className="text-sm text-slate-600 mt-1">
          {tx("Khi bật, sau khi nhập đúng mật khẩu bạn phải nhập thêm mã 6 số được gửi tới email")}{' '}
          <strong>{currentUser.email}</strong>{tx(". Người khác biết mật khẩu cũng không đăng nhập được.")}
        </p>
      </div>

      {status && <Toast type={status.type} message={status.message} onClose={() => setStatus(null)} />}

      {enabled ? (
        <>
          <div className="flex items-center gap-2 text-emerald-700 font-medium bg-emerald-50 p-3 rounded-md border border-emerald-200">
            <ShieldCheck className="w-5 h-5" />
            {tx("Đang bật: mỗi lần đăng nhập cần mã gửi qua email")}
          </div>
          {confirming ? (
            <form onSubmit={handleDisable} className="space-y-3">
              <Input
                label={tx("Nhập mật khẩu hiện tại để tắt")}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <div className="flex gap-2">
                <Button type="submit" variant="danger-outline" isLoading={isLoading}>
                  {tx("Xác nhận tắt")}
                </Button>
                <Button type="button" variant="ghost" onClick={() => { setConfirming(false); setPassword(''); }}>
                  {tx("Huỷ")}
                </Button>
              </div>
            </form>
          ) : (
            <Button variant="outline" onClick={() => setConfirming(true)}>
              <ShieldOff className="w-4 h-4" />
              {tx("Tắt xác thực 2 lớp")}
            </Button>
          )}
        </>
      ) : confirming ? (
        <form onSubmit={handleEnable} className="space-y-3">
          <Input
            label={tx("Nhập mật khẩu hiện tại để bật")}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <div className="flex gap-2">
            <Button type="submit" isLoading={isLoading}>
              {tx("Xác nhận bật")}
            </Button>
            <Button type="button" variant="ghost" onClick={() => { setConfirming(false); setPassword(''); }}>
              {tx("Huỷ")}
            </Button>
          </div>
        </form>
      ) : (
        <Button onClick={() => setConfirming(true)}>
          <ShieldCheck className="w-4 h-4" />
          {tx("Bật xác thực 2 lớp")}
        </Button>
      )}
    </div>
  );
}
