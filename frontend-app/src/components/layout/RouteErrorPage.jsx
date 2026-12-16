import React, { useEffect } from 'react';
import { Link, isRouteErrorResponse, useRouteError } from 'react-router-dom';
import Button from '../common/Button';
import NotFoundPage from '../../pages/public/NotFoundPage';
import { tx } from "@/i18n";

const RELOAD_FLAG = 'worklify.chunkReloadAt';

/**
 * Phân loại lỗi của router: "notFound" (đường dẫn không tồn tại), "chunk" (lỗi tải mã trang, thường do vừa
 * deploy bản mới nên tên file JS cũ không còn trên server) hoặc "crash" (lỗi khi render/loader).
 */
export function classifyRouteError(error) {
  if (isRouteErrorResponse(error) && error.status === 404) return 'notFound';
  const msg = String(error?.message || error || '');
  if (/dynamically imported module|Importing a module script failed|Failed to fetch dynamically|Loading chunk/i.test(msg)) return 'chunk';
  return 'crash';
}

/**
 * errorElement của router. Trước đây mọi lỗi đều hiện trang 404, kể cả lỗi khi render hay lỗi tải mã trang.
 * - Đường dẫn không tồn tại (404 của router) → NotFoundPage như cũ.
 * - Lỗi tải mã trang → tự tải lại trang một lần (cờ trong sessionStorage chống vòng lặp).
 * - Lỗi khác → thông báo "có lỗi" kèm nút thử lại; ở chế độ dev hiện thêm nội dung lỗi.
 */
export default function RouteErrorPage() {
  const error = useRouteError();
  const kind = classifyRouteError(error);
  const notFound = kind === 'notFound';
  const chunkError = kind === 'chunk';

  useEffect(() => {
    if (!chunkError) return;
    const last = Number(sessionStorage.getItem(RELOAD_FLAG) || 0);
    if (Date.now() - last > 10_000) {
      sessionStorage.setItem(RELOAD_FLAG, String(Date.now()));
      window.location.reload();
    }
  }, [chunkError]);

  if (notFound) return <NotFoundPage />;
  if (!chunkError) console.error('Lỗi giao diện:', error);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 px-4 text-center">
      <p className="text-2xl font-bold text-slate-800 tracking-tight">
        {chunkError ? tx("Ứng dụng vừa được cập nhật") : tx("Đã có lỗi xảy ra")}
      </p>
      <p className="text-slate-500 mt-2 mb-8 max-w-md">
        {chunkError
          ? tx("Vui lòng tải lại trang để dùng phiên bản mới nhất.")
          : tx("Trang này gặp sự cố khi hiển thị. Bạn hãy thử tải lại, nếu vẫn lỗi thì quay về trang chủ.")}
      </p>
      {import.meta.env.DEV && !chunkError && (
        <pre className="theme-light mb-6 max-w-2xl overflow-auto rounded-lg bg-slate-900 p-3 text-left text-xs text-slate-100">
          {String(error?.stack || error?.message || error)}
        </pre>
      )}
      <div className="flex gap-3">
        <Button onClick={() => window.location.reload()}>{tx("Tải lại trang")}</Button>
        <Link to="/"><Button variant="outline">{tx("Quay lại Trang Chủ")}</Button></Link>
      </div>
    </div>
  );
}
