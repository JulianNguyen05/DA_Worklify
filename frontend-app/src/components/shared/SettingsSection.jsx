import React from 'react';

/** Một mục của trang Cài đặt: tên mục bên trái, các thẻ bên phải (màn hình hẹp thì xếp dọc). */
export default function SettingsSection({ title, description, children }) {
  return (
    <section className="grid gap-4 border-t border-slate-200 py-8 first-of-type:border-t-0 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-10">
      <div>
        <h2 className="font-display text-lg font-semibold tracking-tight text-slate-900">{title}</h2>
        <p className="mt-1 text-sm text-slate-500">{description}</p>
      </div>
      <div className="max-w-3xl space-y-4">{children}</div>
    </section>
  );
}
