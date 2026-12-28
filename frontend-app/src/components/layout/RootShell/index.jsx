import React, { useEffect, useRef } from 'react';
import { Outlet, useLocation, useMatches, useNavigation, useNavigationType } from 'react-router-dom';
import { tx } from "@/i18n";
import ChatWidget from '@/components/shared/ChatWidget';
import { ConfirmDialogHost } from '@/components/common/ConfirmDialog';

/**
 * Khung gốc của mọi trang. Các trang được tải theo kiểu lazy (router/index.jsx): khi người dùng bấm
 * sang trang chưa tải, React Router giữ trang hiện tại cho tới khi mã trang mới về. Thanh mảnh ở mép
 * trên báo cho người dùng biết đang tải, nhất là trên mạng chậm.
 */
const DEFAULT_TITLE = tx("Worklify - Hệ thống tuyển dụng");

export default function RootShell() {
  const navigation = useNavigation();
  const loading = navigation.state === 'loading';
  const matches = useMatches();

  // Tiêu đề tab trình duyệt theo trang (handle.title khai báo ở router), để nhiều tab mở cùng lúc vẫn phân biệt được
  const title = [...matches].reverse().find((m) => m.handle?.title)?.handle.title;
  useEffect(() => {
    document.title = title ? `${title} | Worklify` : DEFAULT_TITLE;
  }, [title]);

  // Sang trang khác thì về đầu trang (nút Quay lại để trình duyệt tự khôi phục vị trí). Chỉ đổi ?bộ-lọc thì giữ nguyên.
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  const lastPath = useRef(pathname);
  useEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    if (navigationType !== 'POP') window.scrollTo(0, 0);
  }, [pathname, navigationType]);

  return (
    <>
      <div
        role="progressbar"
        aria-hidden={!loading}
        aria-label={tx("Đang tải trang")}
        className={`fixed top-0 left-0 right-0 z-[9999] h-0.5 overflow-hidden pointer-events-none transition-opacity duration-200 ${loading ? 'opacity-100' : 'opacity-0'}`}
      >
        <div className="h-full w-1/3 bg-brand-600 animate-route-progress" />
      </div>
      <Outlet />
      {/* Trợ lý Worklify nổi ở góc phải dưới; tự ẩn ở trang đăng nhập, in CV, trang admin */}
      <ChatWidget />
      {/* Hộp xác nhận dùng chung (confirmDialog) */}
      <ConfirmDialogHost />
    </>
  );
}
