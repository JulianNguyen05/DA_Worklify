import React from "react";
import { FileText, ExternalLink, Trash2 } from "lucide-react";
import cvFileService from "@/features/files/cvFileService";
import { tx, locale } from "@/i18n";

/**
 * CV ứng viên tự tải lên (file PDF có sẵn, isGenerated = false). Dùng để ứng tuyển như CV tạo trên Worklify,
 * nhưng không chỉnh sửa được trên trình tạo CV.
 */
export default function UploadedCvList({ cvs, onDelete, onError }) {
  const handleView = async (cvId) => {
    try {
      await cvFileService.openCvPdf(cvId);
    } catch {
      onError?.(tx("Không mở được file PDF của CV."));
    }
  };

  if (cvs.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-slate-300 bg-surface px-4 py-6 text-center text-sm text-slate-500">
        {tx("Chưa có CV tải lên. Bấm \"Tải CV có sẵn (PDF)\" để dùng file CV bạn đã có khi ứng tuyển.")}
      </p>
    );
  }

  return (
    <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-surface">
      {cvs.map((cv) => (
        <li key={cv.id} className="flex items-center gap-3 px-4 py-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
            <FileText className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-800" title={cv.fileName}>{cv.fileName || "CV.pdf"}</p>
            <p className="text-xs text-slate-500">
              {tx("Tải lên ngày {{date}}", {
                date: new Date(cv.createdAt).toLocaleDateString(locale, { day: "2-digit", month: "2-digit", year: "numeric" }),
              })}
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleView(cv.id)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <ExternalLink className="h-4 w-4" /> {tx("Xem")}
          </button>
          <button
            type="button"
            onClick={() => onDelete(cv.id)}
            title={tx("Xóa CV")}
            aria-label={tx("Xóa CV")}
            className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </li>
      ))}
    </ul>
  );
}
