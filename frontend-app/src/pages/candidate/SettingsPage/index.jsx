import React from 'react';
import PageHeader from '@/components/common/PageHeader';
import SettingsSection from '@/components/shared/SettingsSection';
import PasswordSettingsCard from '@/components/shared/PasswordSettingsCard';
import MfaSettingsCard from '@/components/shared/MfaSettingsCard';
import JobAlertSettingsCard from '@/components/shared/JobAlertSettingsCard';
import LanguageSettingsCard from '@/components/shared/LanguageSettingsCard';
import ThemeSettingsCard from '@/components/shared/ThemeSettingsCard';
import { tx } from '@/i18n';

export default function SettingsPage() {
  return (
    <div className="page-container pb-8 pt-8">
      <PageHeader title={tx("Cài đặt")} description={tx("Mật khẩu, xác thực 2 lớp, báo việc hợp, ngôn ngữ và giao diện.")} />
      <SettingsSection title={tx("Bảo mật")} description={tx("Mật khẩu và cách đăng nhập vào tài khoản.")}>
        <PasswordSettingsCard />
        <MfaSettingsCard />
      </SettingsSection>
      <SettingsSection title={tx("Thông báo")} description={tx("Khi nào Worklify báo cho bạn về việc mới.")}>
        <JobAlertSettingsCard />
      </SettingsSection>
      <SettingsSection title={tx("Hiển thị")} description={tx("Ngôn ngữ và màu nền, chỉ áp dụng cho trình duyệt này.")}>
        <LanguageSettingsCard />
        <ThemeSettingsCard />
      </SettingsSection>
    </div>
  );
}
