import React from 'react';
import { Languages } from 'lucide-react';
import { LANGUAGES, lang, setLanguage, tx } from '@/i18n';
import { cn } from '@/utils/cn';

/**
 * Nút chuyển ngôn ngữ VI / EN. Đổi ngôn ngữ sẽ lưu lựa chọn rồi tải lại trang
 * (xem src/i18n/index.js), nên nhắc người dùng lưu thay đổi trước nếu đang soạn dở.
 */
export default function LanguageSwitcher({ className }) {
  return (
    <div
      role="group"
      aria-label={tx("Ngôn ngữ")}
      title={tx("Ngôn ngữ")}
      className={cn('inline-flex items-center gap-0.5 rounded-full border border-slate-200 bg-surface p-0.5 text-xs font-semibold', className)}
    >
      <Languages className="mx-1 h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
      {LANGUAGES.map((l) => (
        <button
          key={l.code}
          type="button"
          onClick={() => setLanguage(l.code)}
          aria-pressed={lang === l.code}
          title={l.label}
          className={cn(
            'rounded-full px-2 py-1 transition-colors',
            lang === l.code ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100',
          )}
        >
          {l.short}
        </button>
      ))}
    </div>
  );
}
