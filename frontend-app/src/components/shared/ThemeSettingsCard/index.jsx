import React from 'react';
import { Check, Palette } from 'lucide-react';
import { tx } from '@/i18n';
import { useTheme } from '@/theme';
import { THEME_OPTIONS } from '@/components/common/ThemeSwitcher';
import { cn } from '@/utils/cn';

/**
 * Chọn giao diện sáng/tối ở trang Cài đặt. Lựa chọn lưu trên trình duyệt (localStorage), không gửi
 * lên backend. CV và file PDF xuất ra luôn nền trắng.
 */
export default function ThemeSettingsCard() {
  const { preference, setTheme } = useTheme();
  return (
    <div className="card p-6 space-y-4">
      <div>
        <h3 className="flex items-center gap-2 text-lg font-semibold text-slate-800">
          <Palette className="h-5 w-5 text-brand-600" />
          {tx("Giao diện")}
        </h3>
        <p className="text-sm text-slate-600 mt-1">
          {tx("Áp dụng cho trình duyệt này. CV và file PDF xuất ra luôn giữ nền trắng.")}
        </p>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        {THEME_OPTIONS.map(({ code, label, icon: Icon }) => {
          const active = preference === code;
          return (
            <button
              key={code}
              type="button"
              onClick={() => setTheme(code)}
              aria-pressed={active}
              className={cn(
                'flex items-center justify-between rounded-lg border px-4 py-3 text-left text-sm font-medium transition-colors',
                active ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50',
              )}
            >
              <span className="flex items-center gap-2">
                <Icon className="h-4 w-4" aria-hidden="true" />
                {tx(label)}
              </span>
              {active && <Check className="h-4 w-4" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
