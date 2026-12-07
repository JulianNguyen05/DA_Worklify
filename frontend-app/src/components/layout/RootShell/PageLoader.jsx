import React from 'react';
import { tx } from "@/i18n";

/** Hiện trong lúc tải mã của trang đầu tiên (lần mở web đầu tiên, trước khi trang hiển thị). */
export default function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50" role="status" aria-label={tx("Đang tải")}>
      <div className="h-8 w-8 rounded-full border-2 border-slate-200 border-t-brand-600 animate-spin" />
    </div>
  );
}
