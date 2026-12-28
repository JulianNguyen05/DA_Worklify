import React from 'react';
import PageHeader from '@/components/common/PageHeader';
import SettingsSection from '@/components/shared/SettingsSection';
import PasswordSettingsCard from '@/components/shared/PasswordSettingsCard';
import MfaSettingsCard from '@/components/shared/MfaSettingsCard';
import LanguageSettingsCard from '@/components/shared/LanguageSettingsCard';
import ThemeSettingsCard from '@/components/shared/ThemeSettingsCard';
import { tx } from '@/i18n';

export default function SettingsPage() {
  return (
    <div>
      <PageHeader title={tx("Cài đặt tài khoản")} description={tx("Mật khẩu, xác thực 2 lớp, ngôn ngữ và giao diện.")} />
      <SettingsSection title={tx("Bảo mật")} description={tx("Mật khẩu và cách đăng nhập vào tài khoản.")}>
        <PasswordSettingsCard />
        <MfaSettingsCard />
      </SettingsSection>
      <SettingsSection title={tx("Hiển thị")} description={tx("Ngôn ngữ và màu nền, chỉ áp dụng cho trình duyệt này.")}>
        <LanguageSettingsCard />
        <ThemeSettingsCard />
      </SettingsSection>
    </div>
  );
}
