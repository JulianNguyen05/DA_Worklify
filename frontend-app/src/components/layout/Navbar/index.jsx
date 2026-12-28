import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, LayoutDashboard } from 'lucide-react';
import Logo from '../../common/Logo';
import { buttonClasses } from '../../common/Button';
import UserMenu from '../UserMenu';
import ActivePill from '../../common/ActivePill';
import NotificationBell from '../NotificationBell';
import LanguageSwitcher from '../../common/LanguageSwitcher';
import ThemeSwitcher from '../../common/ThemeSwitcher';
import { PUBLIC_LINKS, CANDIDATE_LINKS, ROLE_HOME, findActivePath } from '../navConfig';
import { cn } from '@/utils/cn';
import { getRole } from '@/features/auth/session';
import { tx } from "@/i18n";

/** Thanh điều hướng trên cùng cho khu vực public + ứng viên (MainLayout). */
export default function Navbar({ onStage = false }) {
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const role = getRole();
  const isAuthenticated = role !== null;

  useEffect(() => setMobileOpen(false), [location.pathname]);

  let links = PUBLIC_LINKS;
  if (isAuthenticated && role === 'CANDIDATE') links = CANDIDATE_LINKS;
  else if (isAuthenticated && ROLE_HOME[role]) {
    links = [{ name: tx("Bảng điều khiển"), path: ROLE_HOME[role], icon: LayoutDashboard }, ...PUBLIC_LINKS];
  }
  const activePath = findActivePath(location.pathname, links.map((l) => l.path));
  // Ứng viên có 8 mục: dưới 1280px không đủ chỗ cạnh nút giao diện/ngôn ngữ/tài khoản (chữ bị xuống 2 dòng),
  // nên chuyển sang menu thu gọn sớm hơn. Class viết đủ để Tailwind quét được.
  const wide = links.length > 4;
  const logoTo = isAuthenticated && ROLE_HOME[role] ? ROLE_HOME[role] : '/';

  return (
    <header className={'dark home-stage sticky top-0 z-50 border-b border-white/10 bg-surface/95 backdrop-blur-md'}>
      <div className="page-container flex h-16 items-center gap-6">
        <Logo to={logoTo} />

        <nav className={cn('relative hidden flex-1 items-center gap-1', wide ? 'xl:flex' : 'lg:flex')}>
          <ActivePill value={activePath} className="rounded-lg bg-white/12" />
          {links.map((l) => (
            <Link
              key={l.path}
              to={l.path}
              data-active={activePath === l.path}
              className={cn(
                'relative whitespace-nowrap rounded-lg py-2 text-sm font-medium transition-colors',
                wide ? 'px-2.5' : 'px-3',
                activePath === l.path ? 'text-slate-900' : 'text-slate-600 hover:text-slate-900',
              )}
            >
              {l.name}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {!onStage && <ThemeSwitcher className="hidden sm:inline-flex" />}
          <LanguageSwitcher className="hidden sm:inline-flex" />
          {!isAuthenticated ? (
            <>
              <Link to="/auth/login" className={buttonClasses({ variant: 'ghost', size: 'sm', className: 'hidden sm:inline-flex' })}>
                {tx("Đăng nhập")}
              </Link>
              <Link to="/auth/register" className={buttonClasses({ size: 'sm' })}>
                {tx("Đăng ký")}
              </Link>
            </>
          ) : (
            <>
              <NotificationBell />
              <UserMenu compact={wide} />
            </>
          )}
          <button
            type="button"
            className={cn('ml-1 flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100', wide ? 'xl:hidden' : 'lg:hidden')}
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? tx("Đóng menu") : tx("Mở menu")}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className={cn('border-t border-slate-200 bg-surface animate-fade-in', wide ? 'xl:hidden' : 'lg:hidden')}>
          <nav className="page-container grid gap-1 py-3">
            {links.map(({ name, path, icon: Icon }) => (
              <Link
                key={path}
                to={path}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium',
                  activePath === path ? 'bg-brand-50 text-brand-700' : 'text-slate-700 hover:bg-slate-50',
                )}
              >
                <Icon className="h-[18px] w-[18px] opacity-70" />
                {name}
              </Link>
            ))}
            <div className="mt-2 flex items-center gap-2 sm:hidden">
              {!onStage && <ThemeSwitcher />}
              <LanguageSwitcher />
            </div>
            {!isAuthenticated && (
              <Link to="/auth/login" className={buttonClasses({ variant: 'outline', className: 'mt-2 w-full' })}>
                {tx("Đăng nhập")}
              </Link>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
