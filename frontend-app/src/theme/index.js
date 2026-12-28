// src/theme/index.js
/**
 * Giao diện sáng / tối / theo hệ thống.
 *
 * - Lựa chọn lưu ở localStorage['worklify.theme'] ('light' | 'dark' | 'system', mặc định 'system').
 * - Áp dụng bằng class .dark trên <html>; Tailwind dùng @custom-variant dark theo class này và
 *   styles/theme-dark.css đổi giá trị các biến màu.
 * - Script nhỏ trong index.html làm việc tương tự TRƯỚC khi React chạy để không nháy trắng; giữ hai
 *   nơi khớp nhau (cùng khoá, cùng quy tắc, cùng bỏ qua /cv-print).
 * - /cv-print (backend Playwright xuất CV ra PDF) luôn sáng.
 * - Đổi theme không cần tải lại trang (khác với đổi ngôn ngữ).
 */
import { useSyncExternalStore } from 'react';

export const THEME_STORAGE_KEY = 'worklify.theme';
export const THEMES = ['light', 'dark', 'system'];

const listeners = new Set();
const media = typeof window !== 'undefined' && window.matchMedia
  ? window.matchMedia('(prefers-color-scheme: dark)')
  : null;

/** Chuẩn hoá giá trị lưu: giá trị lạ hoặc rỗng → 'system'. */
export function normalizeTheme(value) {
  return THEMES.includes(value) ? value : 'system';
}

/** Giao diện thực tế ('light' | 'dark') từ lựa chọn và hệ thống đang tối hay không. */
export function resolveTheme(preference, systemDark) {
  const pref = normalizeTheme(preference);
  if (pref === 'system') return systemDark ? 'dark' : 'light';
  return pref;
}

function readPreference() {
  try {
    return normalizeTheme(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return 'system';
  }
}

const isPrintPage = () =>
  typeof window !== 'undefined' && window.location.pathname.startsWith('/cv-print');

let preference = typeof window !== 'undefined' ? readPreference() : 'system';

function apply() {
  if (typeof document === 'undefined') return;
  const resolved = isPrintPage() ? 'light' : resolveTheme(preference, media?.matches);
  const root = document.documentElement;
  root.classList.toggle('dark', resolved === 'dark');
  root.style.colorScheme = resolved;
}

function emit() {
  apply();
  listeners.forEach((l) => l());
}

/** Lựa chọn hiện tại: 'light' | 'dark' | 'system' */
export function getThemePreference() {
  return preference;
}

/** Đổi giao diện, lưu lại và áp dụng ngay. */
export function setTheme(value) {
  preference = normalizeTheme(value);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    /* localStorage bị chặn: vẫn áp dụng cho lần xem này */
  }
  // Chuyển mờ cả trang nếu trình duyệt hỗ trợ; tắt chuyển động thì CSS bỏ hiệu ứng (motion.css)
  if (typeof document !== 'undefined' && document.startViewTransition) document.startViewTransition(emit);
  else emit();
}

// Theo hệ thống: đổi theo khi người dùng đổi chế độ sáng/tối của máy.
media?.addEventListener?.('change', () => {
  if (preference === 'system') emit();
});

// Đổi ở tab khác thì tab này cũng đổi theo.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== THEME_STORAGE_KEY) return;
    preference = normalizeTheme(e.newValue);
    emit();
  });
}

apply();

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Hook: { preference, resolved, setTheme } — resolved là 'light' | 'dark' đang hiển thị. */
export function useTheme() {
  const pref = useSyncExternalStore(subscribe, getThemePreference, () => 'system');
  const resolved = useSyncExternalStore(
    subscribe,
    () => (document.documentElement.classList.contains('dark') ? 'dark' : 'light'),
    () => 'light',
  );
  return { preference: pref, resolved, setTheme };
}
