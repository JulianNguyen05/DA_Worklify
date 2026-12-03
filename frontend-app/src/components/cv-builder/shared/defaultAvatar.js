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

/** src cho thẻ <img> ảnh đại diện: ảnh người dùng tải lên, hoặc ảnh mặc định. */
export const avatarSrc = (url) =>
  !url || LEGACY_DEFAULT_AVATAR.test(url) ? DEFAULT_AVATAR_URL : getFileUrl(url);
