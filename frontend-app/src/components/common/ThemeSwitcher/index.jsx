import React from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { tx } from '@/i18n';
import { useTheme } from '@/theme';
import { cn } from '@/utils/cn';

/** Ba lựa chọn giao diện; nhãn dịch lúc hiển thị (tx), giá trị lưu giữ nguyên. */
export const THEME_OPTIONS = [
  { code: 'light', label: 'Sáng', icon: Sun },
  { code: 'dark', label: 'Tối', icon: Moon },
  { code: 'system', label: 'Theo hệ thống', icon: Monitor },
];

/**
 * Nút chuyển giao diện Sáng / Tối / Theo hệ thống, đặt cạnh LanguageSwitcher.
 * Đổi giao diện áp dụng ngay, không tải lại trang (xem src/theme/index.js).
 */
export default function ThemeSwitcher({ className }) {
  const { preference, setTheme } = useTheme();
  return (
    <div
      role="group"
      aria-label={tx("Giao diện")}
      className={cn('inline-flex items-center gap-0.5 rounded-full border border-slate-200 bg-surface p-0.5', className)}
    >
      {THEME_OPTIONS.map(({ code, label, icon: Icon }) => {
        const active = preference === code;
        return (
          <button
            key={code}
            type="button"
            onClick={() => setTheme(code)}
            aria-pressed={active}
            aria-label={tx(label)}
            title={tx(label)}
            className={cn(
              'rounded-full p-1.5 transition-colors',
              active ? 'bg-brand-600 text-white' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-700',
            )}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
