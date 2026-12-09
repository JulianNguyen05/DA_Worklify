// Xuất báo cáo phía trình duyệt, không cần thư viện: CSV cho Excel và trang in (người dùng chọn "Lưu thành PDF").

/** Ô bắt đầu bằng = + - @ bị Excel hiểu là công thức: thêm dấu nháy để chặn chèn công thức (CSV injection). */
function csvCell(value) {
  let s = value == null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(headers, rows) {
  return [headers, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
}

/** BOM UTF-8 để Excel đọc đúng tiếng Việt. */
export function downloadCsv(fileName, csv) {
  const blob = new Blob(["﻿", csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const escapeHtml = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** Mở cửa sổ chỉ chứa bảng báo cáo rồi gọi hộp thoại in. Trả về false nếu trình duyệt chặn cửa sổ bật lên. */
export function openPrintableReport({ title, summary, headers, rows, lang = "vi" }) {
  const win = window.open("", "_blank");
  if (!win) return false;
  win.opener = null;
  const html = `<!DOCTYPE html><html lang="${escapeHtml(lang)}"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>
  body { font-family: "Segoe UI", Roboto, Arial, sans-serif; color: #0f172a; margin: 24px; }
  h1 { font-size: 18px; margin: 0 0 6px; }
  p { margin: 0 0 14px; font-size: 12px; color: #475569; }
  table { border-collapse: collapse; width: 100%; font-size: 11px; }
  th, td { border: 1px solid #cbd5e1; padding: 4px 6px; text-align: left; vertical-align: top; }
  th { background: #f1f5f9; }
  tr { page-break-inside: avoid; }
  @page { size: A4 landscape; margin: 12mm; }
</style></head><body>
<h1>Worklify — ${escapeHtml(title)}</h1>
<p>${summary.map(escapeHtml).join(" · ")}</p>
<table><thead><tr>${headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead>
<tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>
</body></html>`;
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  win.print();
  return true;
}
