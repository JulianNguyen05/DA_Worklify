import React from 'react';
import { Check, Languages } from 'lucide-react';
import { LANGUAGES, lang, setLanguage, tx } from '@/i18n';
import { cn } from '@/utils/cn';

/**
 * Chọn ngôn ngữ giao diện ở trang Cài đặt. Lựa chọn lưu trên trình duyệt (localStorage), không gửi
 * lên backend. Nội dung CV và thông báo từ máy chủ không đổi theo ngôn ngữ này.
 */
export default function LanguageSettingsCard() {
  return (
    <div className="card p-6 space-y-4">
      <div>
        <h3 className="flex items-center gap-2 text-lg font-semibold text-slate-800">
          <Languages className="h-5 w-5 text-brand-600" />
          {tx("Ngôn ngữ giao diện")}
        </h3>
        <p className="text-sm text-slate-600 mt-1">
          {tx("Áp dụng cho trình duyệt này. Nội dung CV của bạn và một số thông báo từ máy chủ vẫn giữ nguyên ngôn ngữ gốc.")}
        </p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {LANGUAGES.map((l) => {
          const active = lang === l.code;
          return (
            <button
              key={l.code}
              type="button"
              onClick={() => setLanguage(l.code)}
              aria-pressed={active}
              className={cn(
                'flex items-center justify-between rounded-lg border px-4 py-3 text-left text-sm font-medium transition-colors',
                active ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50',
              )}
            >
              <span>
                <span className="mr-2 rounded bg-surface px-1.5 py-0.5 text-xs font-bold text-slate-500 ring-1 ring-slate-200">{l.short}</span>
                {l.label}
              </span>
              {active && <Check className="h-4 w-4" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
