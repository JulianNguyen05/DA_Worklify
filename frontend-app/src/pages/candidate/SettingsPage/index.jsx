import React, { useState } from 'react';
import authService from '../../../features/auth/authService';
import MfaSettingsCard from '../../../components/shared/MfaSettingsCard';
import LanguageSettingsCard from '../../../components/shared/LanguageSettingsCard';
import ThemeSettingsCard from '../../../components/shared/ThemeSettingsCard';
import JobAlertSettingsCard from '../../../components/shared/JobAlertSettingsCard';
import PageHeader from "@/components/common/PageHeader";
import { tx } from "@/i18n";

export default function SettingsPage() {
    const [oldPassword, setOldPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setMessage('');
        setError('');

        // Kiểm tra khớp mật khẩu ở phía Frontend
        if (newPassword !== confirmPassword) {
            setError(tx("Mật khẩu xác nhận không khớp."));
            return;
        }

        setIsLoading(true);
        try {
            // Lấy userId từ localStorage
            const currentUser = authService.getCurrentUser();
            if (!currentUser || !currentUser.userId) {
                setError(tx("Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại."));
                return;
            }

            // Gọi API
            await authService.changePassword(currentUser.userId, {
                oldPassword: oldPassword,
                newPassword: newPassword
            });
            
            setMessage(tx("Đổi mật khẩu thành công!"));
            // Reset form
            setOldPassword('');
            setNewPassword('');
            setConfirmPassword('');
            
        } catch (err) {
            // Bắt lỗi từ backend (ví dụ: Sai mật khẩu cũ)
            setError(err.response?.data?.message || tx("Đã xảy ra lỗi khi đổi mật khẩu."));
        } finally {
            setIsLoading(false);
        }
    };

    // Đổi từ style inline sang lớp Tailwind để theo giao diện sáng/tối.
    const fields = [
        { label: tx("Mật khẩu hiện tại"), value: oldPassword, set: setOldPassword, placeholder: tx("Nhập mật khẩu hiện tại") },
        { label: tx("Mật khẩu mới"), value: newPassword, set: setNewPassword, placeholder: tx("Nhập mật khẩu mới"), minLength: 8 },
        { label: tx("Xác nhận mật khẩu mới"), value: confirmPassword, set: setConfirmPassword, placeholder: tx("Nhập lại mật khẩu mới"), minLength: 8 },
    ];

    return (
        <div className="page-container py-8">
            <PageHeader overlap title={tx("Cài đặt")} description={tx("Mật khẩu, xác thực 2 lớp, báo việc hợp, ngôn ngữ và giao diện.")} />
            <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
            <div className="card p-6">

                <div className="change-password-section">
                    <h3 className="mb-4 text-lg font-semibold text-slate-800">{tx("Đổi mật khẩu")}</h3>

                    {/* Hiển thị thông báo */}
                    {message && <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{message}</div>}
                    {error && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

                    <form onSubmit={handleSubmit} className="space-y-4">
                        {fields.map((f) => (
                            <div key={f.label}>
                                <label className="field-label">{f.label} <span className="text-red-600">*</span></label>
                                <input
                                    type="password"
                                    value={f.value}
                                    onChange={(e) => f.set(e.target.value)}
                                    required
                                    placeholder={f.placeholder}
                                    minLength={f.minLength}
                                    className="field-input"
                                />
                            </div>
                        ))}

                        <button
                            type="submit"
                            disabled={isLoading}
                            className="rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {isLoading ? tx("Đang xử lý...") : tx("Lưu mật khẩu mới")}
                        </button>
                    </form>
                </div>
            </div>

            {/* Bảo mật 2 lớp: mã đăng nhập gửi qua email */}
            <MfaSettingsCard />

            {/* Báo tin mới hợp với hồ sơ */}
            <JobAlertSettingsCard />

            {/* Ngôn ngữ giao diện */}
            <LanguageSettingsCard />

            {/* Giao diện sáng / tối */}
            <ThemeSettingsCard />
            </div>
        </div>
    );
}
