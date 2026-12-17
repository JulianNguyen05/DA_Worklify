// src/components/candidate-profile/shared/formControls.jsx
// Ô nhập dùng chung cho chế độ "Chỉnh sửa hồ sơ" (ProfileEditor): nhãn phía trên, viền rõ,
// màu theo token nên đúng ở cả giao diện sáng và tối.
import React from 'react';

export const inputClass = 'w-full min-w-0 rounded-lg border border-slate-200 bg-surface px-3 py-2 text-sm text-slate-900 '
  + 'placeholder:text-slate-400 outline-none transition-colors hover:border-slate-300 '
  + 'focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 disabled:cursor-not-allowed disabled:opacity-50';

/** Nhãn + ô nhập. `span` = chiếm hết hàng trong lưới 2 cột. */
export function Field({ label, required, hint, span = false, children }) {
  return (
    <label className={`block min-w-0 ${span ? '@md:col-span-2' : ''}`}>
      <span className="mb-1 block text-xs font-medium text-slate-500">
        {label}{required && <span className="text-rose-500"> *</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-400">{hint}</span>}
    </label>
  );
}

/** Lưới tự co theo bề rộng khung chứa (container query): hẹp 1 cột, rộng 2 cột. */
export function FieldGrid({ children, className = '' }) {
  return (
    <div className="@container">
      <div className={`grid grid-cols-1 gap-3 @md:grid-cols-2 ${className}`}>{children}</div>
    </div>
  );
}
