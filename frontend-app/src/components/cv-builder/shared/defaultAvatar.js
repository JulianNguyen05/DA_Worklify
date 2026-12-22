// src/components/cv-builder/shared/defaultAvatar.js
import { getFileUrl } from "../../../utils/fileUrl";

/**
 * Ảnh đại diện mặc định của CV (hình người xám) dạng SVG nhúng sẵn, không phụ thuộc file trên server.
 * Trước đây các mẫu dùng http://localhost:8080/uploads/logos/user.jpg — file này không tồn tại
 * (thư mục uploads chỉ chứa file người dùng tải lên) nên ảnh luôn bị vỡ.
 */
const AVATAR_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
<rect width="120" height="120" fill="#e2e8f0"/>
<circle cx="60" cy="46" r="22" fill="#94a3b8"/>
<path d="M18 112c4-24 22-36 42-36s38 12 42 36z" fill="#94a3b8"/>
</svg>`;

export const DEFAULT_AVATAR_URL = `data:image/svg+xml;utf8,${encodeURIComponent(AVATAR_SVG)}`;

// URL mặc định cũ vẫn còn trong rawText của các CV đã lưu
const LEGACY_DEFAULT_AVATAR = /\/uploads\/logos\/user\.jpg$/;

/**
 * src cho thẻ <img> ảnh đại diện: ảnh người dùng tải lên, hoặc ảnh mặc định.
 * Chỉ nhận ảnh trong /uploads/ của backend, data:image/... (ảnh vừa chọn, chưa tải lên) và blob:.
 * URL tuyệt đối tới nơi khác bị thay bằng ảnh mặc định: trang /cv-print được Chromium phía server mở
 * để xuất PDF, để nguyên thì CV có thể khiến máy chủ gửi request vào mạng nội bộ (SSRF).
 */
export const avatarSrc = (url) => {
  if (!url || typeof url !== "string" || LEGACY_DEFAULT_AVATAR.test(url)) return DEFAULT_AVATAR_URL;
  const src = getFileUrl(url);
  if (/^data:image\//i.test(src) || /^blob:/i.test(src)) return src;
  try {
    const u = new URL(src);
    const uploads = new URL(getFileUrl("x"));
    if (u.origin === uploads.origin && u.pathname.startsWith("/uploads/")) return src;
  } catch {
    // URL hỏng
  }
  return DEFAULT_AVATAR_URL;
};
