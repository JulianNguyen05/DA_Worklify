import React from "react";
import { FileText, ExternalLink, Trash2, Upload } from "lucide-react";
import cvFileService from "@/features/files/cvFileService";
import { tx, locale } from "@/i18n";

/**
 * CV ứng viên tự tải lên (file PDF có sẵn, isGenerated = false). Dùng để ứng tuyển như CV tạo trên Worklify,
 * nhưng không chỉnh sửa được trên trình tạo CV.
 */
export default function UploadedCvList({ cvs, onDelete, onError, onUpload, isUploading = false }) {
  const handleView = async (cvId) => {
    try {
      await cvFileService.openCvPdf(cvId);
    } catch {
      onError?.(tx("Không mở được file PDF của CV."));
    }
  };

  if (cvs.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-surface px-6 py-8 text-center sm:flex-row sm:text-left">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
          <FileText className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-800">{tx("Chưa có CV tải lên")}</p>
          <p className="mt-0.5 text-sm text-slate-500">
            {tx("Tải file PDF bạn đã có để chọn khi ứng tuyển, tối đa 10MB.")}
          </p>
        </div>
        {onUpload && (
          <button
            type="button"
            onClick={onUpload}
            disabled={isUploading}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-slate-200 bg-surface px-3.5 py-2 text-sm font-semibold text-slate-700 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 disabled:cursor-wait disabled:opacity-60"
          >
            <Upload className="h-4 w-4" />
            {isUploading ? tx("Đang tải lên...") : tx("Tải CV có sẵn (PDF)")}
          </button>
        )}
      </div>
    );
  }

  return (
    <ul className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-surface shadow-card">
      {cvs.map((cv) => (
        <li key={cv.id} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50 sm:px-5">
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
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-surface px-3 py-1.5 text-sm font-medium text-slate-700 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700"
          >
            <ExternalLink className="h-4 w-4" /> {tx("Xem")}
          </button>
          <button
            type="button"
            onClick={() => onDelete(cv.id)}
            title={tx("Xóa CV")}
            aria-label={tx("Xóa CV")}
            className="rounded-lg border border-slate-200 bg-surface p-2 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </li>
      ))}
    </ul>
  );
}
