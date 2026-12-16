// Phiên đăng nhập: nguồn duy nhất là localStorage['user'] (AuthResponse: accessToken, role, userId...).
// Trước đây còn lưu lẻ 'accessToken' và 'userRole'; mỗi nơi đọc một khoá nên dễ lệch nhau
// (còn sót 'accessToken' cũ là Navbar tưởng vẫn đăng nhập). Mọi chỗ cần token/vai trò đọc qua đây.
const KEY = 'user';
const LEGACY_KEYS = ['accessToken', 'userRole'];

export function getSession() {
  const raw = localStorage.getItem(KEY);
  if (!raw) return null;
  try {
    const user = JSON.parse(raw);
    return user && typeof user.accessToken === 'string' && user.accessToken ? user : null;
  } catch {
    return null;
  }
}

export const getAccessToken = () => getSession()?.accessToken || null;
export const getRole = () => getSession()?.role || null;
export const isLoggedIn = () => getSession() !== null;

export function saveSession(authData) {
  if (!authData?.accessToken) return;
  localStorage.setItem(KEY, JSON.stringify(authData));
  LEGACY_KEYS.forEach((k) => localStorage.removeItem(k));
}

export function updateSession(patch) {
  const user = getSession();
  if (user) localStorage.setItem(KEY, JSON.stringify({ ...user, ...patch }));
}

export function clearSession() {
  localStorage.removeItem(KEY);
  LEGACY_KEYS.forEach((k) => localStorage.removeItem(k));
}
