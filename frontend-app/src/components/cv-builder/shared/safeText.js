// src/components/cv-builder/shared/safeText.js
/**
 * Chuyển dữ liệu đọc từ file của người dùng (chữ OCR, JSON của trình tạo CV khác...) thành
 * CHỮ THƯỜNG AN TOÀN trước khi đưa vào CV Builder.
 *
 * Các template hiển thị nội dung bằng dangerouslySetInnerHTML, nên nếu giữ nguyên HTML trong file
 * (vd `<img src=x onerror=...>`) thì script sẽ chạy — kể cả khi nhà tuyển dụng mở CV đã lưu.
 * Vì vậy: bỏ thẻ HTML (giữ xuống dòng / gạch đầu dòng), rồi escape các ký tự đặc biệt.
 */

import DOMPurify from "dompurify";

const ENTITIES = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": " " };

/** HTML (vd mô tả của Reactive Resume) -> chữ thường, giữ xuống dòng và gạch đầu dòng. */
export const htmlToText = (html) =>
  String(html)
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\s*li[^>]*>/gi, "\n- ")
    .replace(/<\/\s*(p|div|h[1-6]|ul|ol)\s*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (m) => ENTITIES[m])
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

export const escapeHtml = (text) =>
  String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

/** Giá trị bất kỳ -> chuỗi an toàn để render bằng innerHTML. null/undefined/object -> "". */
export const toSafeText = (value) => {
  if (value == null) return "";
  if (typeof value !== "string" && typeof value !== "number") return "";
  return escapeHtml(htmlToText(value));
};

export default toSafeText;

/**
 * Làm sạch mọi chuỗi trong dữ liệu CV định dạng Worklify đọc từ PDF. Marker WORKLIFY_CV_V1 ai cũng
 * tự ghi được, nên không tin nội dung: giữ định dạng hợp lệ (in đậm, xuống dòng...) nhưng bỏ script,
 * thuộc tính on*... bằng DOMPurify.
 */
export const sanitizeDeep = (value) => {
  // Không có DOM (vd chạy test bằng Node) thì DOMPurify không dùng được -> chuyển hẳn thành chữ thường
  if (typeof value === "string") {
    return typeof DOMPurify.sanitize === "function" ? DOMPurify.sanitize(value) : toSafeText(value);
  }
  if (Array.isArray(value)) return value.map(sanitizeDeep);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, sanitizeDeep(v)]));
  }
  return value;
};
