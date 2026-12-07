// src/components/cv-builder/shared/ImportNoticeBanner.jsx
import React from "react";
import { AlertTriangle, X } from "lucide-react";
import { tx } from "@/i18n";

/**
 * Dải cảnh báo cố định ở đầu CV Builder sau khi nhập CV từ file (CV trơn hoặc JSON của trình tạo CV
 * khác). Hiện tới khi người dùng đóng hoặc lưu CV, để không bị lỡ như toast 3 giây.
 *
 * @param {{ title: string, items: string[] } | null} notice
 */
export default function ImportNoticeBanner({ notice, onClose }) {
  if (!notice) return null;
  return (
    <div
      role="alert"
      className="flex items-start gap-3 px-4 py-3 bg-amber-50 border-b border-amber-200 text-amber-900 z-10"
    >
      <AlertTriangle size={20} className="shrink-0 mt-0.5 text-amber-600" />
      <div className="flex-1 min-w-0 text-sm">
        <p className="font-semibold">{notice.title}</p>
        {notice.items?.length > 0 && (
          <ul className="mt-1 list-disc pl-5 space-y-0.5 text-amber-800">
            {notice.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        )}
      </div>
      <button
        type="button"
        onClick={onClose}
        className="shrink-0 p-1 rounded-md text-amber-700 hover:bg-amber-100"
        title={tx("Đã hiểu, ẩn thông báo")}
        aria-label={tx("Ẩn thông báo")}
      >
        <X size={18} />
      </button>
    </div>
  );
}
