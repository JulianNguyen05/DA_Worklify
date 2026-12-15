import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { getRole, isLoggedIn } from '@/features/auth/session';
import { ROLE_HOME } from './navConfig';

/**
 * Chặn route theo vai trò ở phía giao diện (backend vẫn tự kiểm tra quyền với từng API).
 * Chưa đăng nhập → về trang đăng nhập, kèm `from` để quay lại sau khi đăng nhập;
 * sai vai trò → về trang chủ của vai trò đang đăng nhập.
 */
export default function RequireRole({ role, children }) {
  const location = useLocation();
  if (!isLoggedIn()) {
    return <Navigate to="/auth/login" replace state={{ from: location.pathname + location.search }} />;
  }
  const current = getRole();
  if (current !== role) {
    return <Navigate to={ROLE_HOME[current] || '/'} replace />;
  }
  return children ?? <Outlet />;
}
