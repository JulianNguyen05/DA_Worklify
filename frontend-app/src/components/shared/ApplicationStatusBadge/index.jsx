import React from 'react';
import { tx } from "@/i18n";

export default function ApplicationStatusBadge({ status }) {
  const config = {
    PENDING: { text: tx("Chờ duyệt"), classes: 'bg-amber-50 text-amber-700 border-amber-200' },
    REVIEWING: { text: tx("Đang xem xét"), classes: 'bg-brand-50 text-brand-700 border-brand-200' },
    ACCEPTED: { text: tx("Mời phỏng vấn"), classes: 'bg-green-50 text-green-700 border-green-200' },
    REJECTED: { text: tx("Từ chối"), classes: 'bg-red-50 text-red-700 border-red-200' },
  };

  const current = config[status?.toUpperCase()] || { 
    text: status || tx("Không rõ"), 
    classes: 'bg-slate-50 text-slate-700 border-slate-200' 
  };

  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${current.classes}`}>
      <span className="w-1.5 h-1.5 rounded-full mr-1.5 bg-current opacity-70"></span>
      {current.text}
    </span>
  );
}