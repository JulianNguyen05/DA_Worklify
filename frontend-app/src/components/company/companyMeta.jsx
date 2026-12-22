// Thông tin doanh nghiệp dùng chung: trang hồ sơ của NTD, trang công ty công khai, trang duyệt của admin.
import React, { useState } from "react";
import { tx } from "@/i18n";
import { getFileUrl } from "@/utils/fileUrl";
import { cn } from "@/utils/cn";

/** Giá trị gửi lên server (khớp CompanyDetails.COMPANY_SIZES ở backend), chỉ dịch lúc hiển thị. */
export const COMPANY_SIZES = ["1-9", "10-49", "50-99", "100-499", "500-999", "1000+"];

export const companySizeLabel = (size) => (size ? tx("{{size}} nhân viên", { size }) : "");

/** Gợi ý cho ô Lĩnh vực (vẫn gõ tự do được). Lưu nguyên chữ tiếng Việt. */
export const INDUSTRY_SUGGESTIONS = [
  "Công nghệ thông tin", "Tài chính - Ngân hàng", "Fintech", "Thương mại điện tử", "Bán lẻ", "Sản xuất",
  "Giáo dục - Đào tạo", "Y tế - Dược phẩm", "Bất động sản", "Xây dựng", "Logistics - Vận tải",
  "Marketing - Truyền thông", "Du lịch - Khách sạn", "Kế toán - Kiểm toán", "Nhân sự", "Năng lượng",
];

export const withProtocol = (url) => (/^https?:\/\//i.test(url) ? url : `https://${url}`);
export const hostOf = (url) => url.replace(/^https?:\/\//i, "").replace(/\/$/, "");

// Tiền tố loại hình doanh nghiệp: bỏ đi khi lấy chữ cái đại diện, nếu không công ty nào cũng thành "C".
const LEGAL_PREFIX = /^(công ty|cty|ctcp|tnhh|cổ phần|trách nhiệm hữu hạn|một thành viên|mtv|tập đoàn|company|co\.?,?|ltd\.?|jsc)\s+/i;

/** Chữ cái đại diện của công ty, bỏ qua tiền tố "Công ty", "TNHH", "Cổ phần"... */
export function companyInitial(name) {
  let rest = (name || "").trim();
  for (let i = 0; i < 6; i += 1) {
    const next = rest.replace(LEGAL_PREFIX, "");
    if (next === rest) break;
    rest = next;
  }
  return (rest || (name || "").trim()).charAt(0).toUpperCase() || "?";
}

/** Phần tỉnh/thành ở cuối địa chỉ ("12 Lê Lợi, Quận 1, Hồ Chí Minh" → "Hồ Chí Minh"). */
export function addressCity(address) {
  const parts = (address || "").split(",").map((x) => x.trim()).filter(Boolean);
  return parts.length ? parts[parts.length - 1] : "";
}

/** Logo công ty; không có ảnh hoặc ảnh lỗi thì hiện chữ cái đầu. `src` ưu tiên hơn `company.logoUrl` (ảnh xem trước). */
export function CompanyLogo({ company, src, className = "", textClassName = "text-4xl" }) {
  const [brokenSrc, setBrokenSrc] = useState(null);
  const url = src || (company?.logoUrl ? getFileUrl(company.logoUrl) : null);
  const initial = companyInitial(company?.companyName);
  return (
    <div className={cn("relative z-10 flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border-4 border-surface bg-surface shadow-raised ring-1 ring-slate-200", className)}>
      {url && brokenSrc !== url ? (
        <img src={url} alt={company?.companyName || ""} className="h-full w-full object-cover" onError={() => setBrokenSrc(url)} />
      ) : (
        <span className={cn("flex h-full w-full items-center justify-center bg-brand-50 font-bold text-brand-600", textClassName)}>{initial}</span>
      )}
    </div>
  );
}

/**
 * Mức hoàn thiện hồ sơ công ty: mỗi mục có `field` để mở form đúng chỗ.
 * Mô tả tính là đủ khi dài từ 200 ký tự (đủ để ứng viên hiểu công ty làm gì).
 */
export function companyCompleteness(company, hasLogo) {
  const items = [
    { field: "logo", label: tx("Logo công ty"), done: hasLogo },
    { field: "industry", label: tx("Lĩnh vực hoạt động"), done: !!company.industry },
    { field: "companySize", label: tx("Quy mô nhân sự"), done: !!company.companySize },
    { field: "foundedYear", label: tx("Năm thành lập"), done: !!company.foundedYear },
    { field: "address", label: tx("Địa chỉ trụ sở"), done: !!company.address },
    { field: "website", label: tx("Website"), done: !!company.website },
    { field: "description", label: tx("Giới thiệu từ 200 ký tự"), done: (company.description || "").trim().length >= 200 },
  ];
  const done = items.filter((i) => i.done).length;
  return { items, percent: Math.round((done / items.length) * 100) };
}
