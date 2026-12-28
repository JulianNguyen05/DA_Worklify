import React, { useEffect, useState } from 'react';
import { ExternalLink, FileText } from 'lucide-react';
import Button from '@/components/common/Button';
import EmptyState from '@/components/common/EmptyState';
import { Skeleton } from '@/components/common/Spinner';
import cvFileService from '@/features/files/cvFileService';
import { tx } from '@/i18n';

const MAX_PAGES = 10;

/**
 * Xem file CV ngay trong trang. Mỗi trang là một ảnh do backend vẽ, không nhúng PDF vào khung: điện thoại không mở
 * được PDF trong khung, còn trình xem của Edge/Chrome hay tính sai bề ngang nên CV bị cắt.
 */
export default function CvPreview({ cvId, fileName, onError }) {
  const [pages, setPages] = useState([]);
  const [total, setTotal] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!cvId) return undefined;
    const urls = [];
    let cancelled = false;
    setPages([]);
    setTotal(null);
    setFailed(false);
    (async () => {
      try {
        for (let page = 1, last = 1; page <= last; page += 1) {
          const result = await cvFileService.fetchCvPage(cvId, page);
          if (cancelled) return;
          last = Math.min(result.totalPages, MAX_PAGES);
          urls.push(URL.createObjectURL(result.blob));
          setTotal(result.totalPages);
          setPages([...urls]);
        }
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [cvId]);

  const open = () => cvFileService.openCvPdf(cvId).catch(onError);
  const loading = !failed && (total === null || pages.length < Math.min(total, MAX_PAGES));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex min-w-0 items-center gap-2 text-sm font-semibold text-slate-800">
          <FileText className="h-4 w-4 shrink-0 text-brand-600" /> <span className="truncate">{fileName}</span>
        </p>
        <Button variant="outline" size="sm" onClick={open}><ExternalLink className="h-4 w-4" /> {tx("Mở tab mới")}</Button>
      </div>
      {pages.map((url, i) => (
        <img
          key={url}
          src={url}
          alt={tx("Trang {{page}} của CV", { page: i + 1 })}
          className="theme-light w-full rounded-xl border border-slate-200"
        />
      ))}
      {loading && <Skeleton className="aspect-[210/297] w-full rounded-xl" />}
      {failed && (
        <EmptyState icon={FileText} title={tx("Chưa xem được CV")} description={tx("File CV có thể đang được tạo. Tải lại trang sau ít phút.")} />
      )}
      {total > MAX_PAGES && (
        <p className="text-sm text-slate-600">{tx("CV có {{total}} trang, mở tab mới để xem hết.", { total })}</p>
      )}
    </div>
  );
}
