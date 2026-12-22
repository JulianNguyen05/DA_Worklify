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

// ─── Làm sạch HTML nội dung CV lúc render ─────────────────────────────────────
//
// Template CV hiển thị dữ liệu bằng dangerouslySetInnerHTML, và backend mở trang /cv-print bằng Chromium
// phía server để xuất PDF. Nếu để nguyên HTML trong cvData thì `<img src="http://backend-ml:8000/...">`
// khiến máy chủ tự gửi request vào mạng nội bộ (SSRF), còn thuộc tính on* chạy script (XSS).
// Chỉ giữ các thẻ định dạng chữ mà trình soạn thảo CV tạo ra; style chỉ giữ vài thuộc tính chữ
// (cỡ chữ, màu, căn lề... do thanh công cụ execCommand sinh ra) và không nhận url(...).

const CV_ALLOWED_TAGS = ["b", "strong", "i", "em", "u", "s", "strike", "sub", "sup", "br", "p", "div", "span", "ul", "ol", "li", "a", "font"];
const CV_ALLOWED_ATTR = ["href", "style", "color", "size", "align"];
const CV_ALLOWED_CSS = new Set([
  "color", "background-color", "font-size", "font-weight", "font-style",
  "text-decoration", "text-decoration-line", "text-align",
]);
// Giá trị CSS: chỉ chữ, số, #, %, dấu chấm/phẩy/gạch, khoảng trắng và rgb()/rgba(); không url/expression/var
const SAFE_CSS_VALUE = /^(?:[#a-z0-9.,%\s-]|rgba?\([\d\s.,%]*\))*$/i;
const SAFE_COLOR_ATTR = /^#?[a-z0-9]{1,20}$/i;
const SAFE_ALIGN = /^(left|right|center|justify)$/i;

/** Lọc chuỗi style: chỉ giữ thuộc tính chữ trong danh sách và giá trị an toàn. */
export const filterCvStyle = (style) =>
  String(style || "")
    .split(";")
    .map((decl) => {
      const i = decl.indexOf(":");
      if (i < 0) return null;
      const prop = decl.slice(0, i).trim().toLowerCase();
      const value = decl.slice(i + 1).trim();
      if (!CV_ALLOWED_CSS.has(prop) || !value || !SAFE_CSS_VALUE.test(value)) return null;
      return `${prop}: ${value}`;
    })
    .filter(Boolean)
    .join("; ");

let cvPurifier = null;
const getCvPurifier = () => {
  if (cvPurifier) return cvPurifier;
  if (typeof window === "undefined" || typeof DOMPurify !== "function") return null;
  // Instance riêng để hook không ảnh hưởng sanitizeDeep / chỗ khác dùng DOMPurify mặc định
  const purifier = DOMPurify(window);
  if (!purifier.isSupported) return null;
  purifier.addHook("uponSanitizeAttribute", (_node, data) => {
    const name = data.attrName;
    if (name === "style") {
      const filtered = filterCvStyle(data.attrValue);
      if (filtered) data.attrValue = filtered;
      else data.keepAttr = false;
    } else if (name === "color" && !SAFE_COLOR_ATTR.test(data.attrValue || "")) {
      data.keepAttr = false;
    } else if (name === "align" && !SAFE_ALIGN.test(data.attrValue || "")) {
      data.keepAttr = false;
    } else if (name === "size" && !/^[1-7]$/.test(data.attrValue || "")) {
      data.keepAttr = false;
    }
  });
  purifier.addHook("afterSanitizeAttributes", (node) => {
    // href chỉ có nghĩa ở <a>
    if (node.nodeName !== "A" && node.hasAttribute?.("href")) node.removeAttribute("href");
  });
  cvPurifier = purifier;
  return cvPurifier;
};

/**
 * HTML nội dung CV (cvData) -> HTML chỉ còn thẻ định dạng chữ, dùng cho mọi `__html` trong template CV.
 * Chỉ làm sạch lúc render; luồng soạn thảo (onBlur đọc innerHTML) giữ nguyên.
 * Không có DOM (vd chạy test bằng Node) thì chuyển hẳn thành chữ thường đã escape.
 */
export const sanitizeCvHtml = (html) => {
  if (html == null || html === "") return "";
  if (typeof html !== "string" && typeof html !== "number") return "";
  const purifier = getCvPurifier();
  if (!purifier) return toSafeText(html);
  return purifier.sanitize(String(html), {
    ALLOWED_TAGS: CV_ALLOWED_TAGS,
    ALLOWED_ATTR: CV_ALLOWED_ATTR,
    // Regexp này DOMPurify áp cho mọi thuộc tính không nằm trong danh sách "URI-safe", nên khai báo
    // color/size/align là URI-safe (giá trị đã được hook kiểm tra) để chỉ href phải là http/https/mailto.
    ALLOWED_URI_REGEXP: /^(?:https?:|mailto:)/i,
    ADD_URI_SAFE_ATTR: ["color", "size", "align"],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  });
};
