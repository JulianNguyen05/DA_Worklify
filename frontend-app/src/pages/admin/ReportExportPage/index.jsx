import React, { useMemo, useState } from "react";
import { FileDown, Printer, BarChart3 } from "lucide-react";
import Button from "../../../components/common/Button";
import Input from "../../../components/common/Input";
import Toast from "../../../components/common/Toast";
import PageHeader from "../../../components/common/PageHeader";
import { JOB_STATUS, APP_STATUS } from "../../../components/shared/StatusBadges";
import adminService from "../../../features/admin/adminService";
import { tx, locale } from "@/i18n";
import { toCsv, downloadCsv, openPrintableReport } from "./reportExport";

const ROLE_LABEL = { CANDIDATE: tx("Ứng viên"), EMPLOYER: tx("Nhà tuyển dụng"), ADMIN: tx("Quản trị viên") };
const USER_STATUS_LABEL = { ACTIVE: tx("Hoạt động"), BANNED: tx("Bị khoá"), INACTIVE: tx("Chưa kích hoạt") };
const WORK_TYPE_LABEL = {
  FULL_TIME: tx("Toàn thời gian"), PART_TIME: tx("Bán thời gian"), INTERNSHIP: tx("Thực tập"), REMOTE: tx("Từ xa"),
};

const formatDateTime = (v) => (v ? new Date(v).toLocaleString(locale, { dateStyle: "short", timeStyle: "short" }) : "");

// Cột hiển thị/xuất của từng loại báo cáo: key khớp với cột backend trả về
const REPORTS = {
  USERS: {
    label: tx("Tài khoản đăng ký mới"),
    statusLabel: USER_STATUS_LABEL,
    columns: [
      { key: "id", label: "ID" },
      { key: "email", label: tx("Email") },
      { key: "name", label: tx("Tên") },
      { key: "role", label: tx("Vai trò"), format: (v) => ROLE_LABEL[v] || v },
      { key: "status", label: tx("Trạng thái"), format: (v) => USER_STATUS_LABEL[v] || v },
      { key: "createdAt", label: tx("Ngày tạo"), format: formatDateTime },
    ],
  },
  JOBS: {
    label: tx("Tin tuyển dụng đăng mới"),
    statusLabel: Object.fromEntries(Object.entries(JOB_STATUS).map(([k, v]) => [k, v.label])),
    columns: [
      { key: "id", label: "ID" },
      { key: "title", label: tx("Tiêu đề") },
      { key: "company", label: tx("Công ty") },
      { key: "location", label: tx("Địa điểm") },
      { key: "workType", label: tx("Hình thức"), format: (v) => WORK_TYPE_LABEL[v] || v },
      { key: "status", label: tx("Trạng thái"), format: (v) => JOB_STATUS[v]?.label || v },
      { key: "applications", label: tx("Số đơn") },
      { key: "createdAt", label: tx("Ngày đăng"), format: formatDateTime },
    ],
  },
  APPLICATIONS: {
    label: tx("Đơn ứng tuyển"),
    statusLabel: Object.fromEntries(Object.entries(APP_STATUS).map(([k, v]) => [k, v.label])),
    columns: [
      { key: "id", label: "ID" },
      { key: "candidate", label: tx("Ứng viên") },
      { key: "candidateEmail", label: tx("Email") },
      { key: "job", label: tx("Tin tuyển dụng") },
      { key: "company", label: tx("Công ty") },
      { key: "status", label: tx("Trạng thái"), format: (v) => APP_STATUS[v]?.label || v },
      { key: "appliedAt", label: tx("Ngày nộp"), format: formatDateTime },
    ],
  },
};

const PREVIEW_LIMIT = 100;

const isoDate = (d) => {
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
};

export default function ReportExportPage() {
  const today = new Date();
  const [form, setForm] = useState({
    type: "USERS",
    from: isoDate(new Date(today.getFullYear(), today.getMonth(), 1)),
    to: isoDate(today),
  });
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const config = REPORTS[report?.type || form.type];

  // Dòng đã định dạng (nhãn tiếng Việt/Anh, ngày giờ) dùng chung cho bảng xem trước, CSV và bản in
  const formattedRows = useMemo(() => {
    if (!report) return [];
    const cfg = REPORTS[report.type];
    return report.rows.map((row) => cfg.columns.map((c) => {
      const value = row[c.key];
      return c.format ? c.format(value) : value ?? "";
    }));
  }, [report]);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const loadReport = async (e) => {
    e?.preventDefault();
    if (!form.from || !form.to) {
      setError(tx("Vui lòng chọn đầy đủ khoảng thời gian."));
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await adminService.getReport(form.type, form.from, form.to);
      setReport(res.data);
    } catch (err) {
      setReport(null);
      setError(err.response?.data?.message || tx("Không tải được báo cáo."));
    } finally {
      setLoading(false);
    }
  };

  const fileName = report ? `worklify-${report.type.toLowerCase()}-${report.from}_${report.to}` : "";
  const headers = config.columns.map((c) => c.label);
  const title = report ? `${REPORTS[report.type].label} (${report.from} → ${report.to})` : "";
  const summary = report
    ? [
        `${tx("Tổng")}: ${report.total}`,
        ...Object.entries(report.byStatus).map(([s, n]) => `${config.statusLabel[s] || s}: ${n}`),
      ]
    : [];

  return (
    <div>
      <PageHeader
        icon={BarChart3}
        title={tx("Xuất báo cáo")}
        description={tx("Thống kê tài khoản, tin tuyển dụng và đơn ứng tuyển theo khoảng thời gian; xem trước rồi tải CSV hoặc in ra PDF.")}
      />

      <form onSubmit={loadReport} className="card mb-6 grid gap-4 p-5 sm:grid-cols-[1.4fr_1fr_1fr_auto] sm:items-end">
        <div className="flex flex-col gap-1">
          <label htmlFor="report-type" className="text-sm font-medium text-slate-700">{tx("Loại báo cáo")}</label>
          <select
            id="report-type"
            name="type"
            value={form.type}
            onChange={handleChange}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          >
            {Object.entries(REPORTS).map(([key, r]) => <option key={key} value={key}>{r.label}</option>)}
          </select>
        </div>
        <Input label={tx("Từ ngày")} type="date" name="from" value={form.from} max={form.to} onChange={handleChange} required />
        <Input label={tx("Đến ngày")} type="date" name="to" value={form.to} min={form.from} onChange={handleChange} required />
        <Button type="submit" isLoading={loading}>{tx("Xem báo cáo")}</Button>
      </form>

      {error && <Toast type="error" message={error} className="mb-4" />}

      {report && (
        <div className="card p-5">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">{title}</h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {summary.map((s) => (
                  <span key={s} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">{s}</span>
                ))}
              </div>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button
                variant="secondary"
                disabled={report.total === 0}
                onClick={() => downloadCsv(`${fileName}.csv`, toCsv(headers, formattedRows))}
              >
                <FileDown className="h-4 w-4" /> {tx("Tải CSV (Excel)")}
              </Button>
              <Button
                variant="secondary"
                disabled={report.total === 0}
                onClick={() => {
                  const ok = openPrintableReport({ title, summary, headers, rows: formattedRows, lang: locale });
                  if (!ok) setError(tx("Trình duyệt đã chặn cửa sổ in, hãy cho phép cửa sổ bật lên rồi thử lại."));
                }}
              >
                <Printer className="h-4 w-4" /> {tx("In / Lưu PDF")}
              </Button>
            </div>
          </div>

          {report.total === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">{tx("Không có dữ liệu trong khoảng thời gian này.")}</p>
          ) : (
            <>
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="min-w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                    <tr>{headers.map((h) => <th key={h} className="whitespace-nowrap px-3 py-2 font-semibold">{h}</th>)}</tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {formattedRows.slice(0, PREVIEW_LIMIT).map((row, i) => (
                      <tr key={report.rows[i].id ?? i} className="hover:bg-slate-50">
                        {row.map((cell, j) => <td key={j} className="whitespace-nowrap px-3 py-2 text-slate-700">{String(cell)}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {report.total > PREVIEW_LIMIT && (
                <p className="mt-3 text-xs text-slate-500">
                  {tx("Đang xem trước {{shown}}/{{total}} dòng; file tải về có đầy đủ dữ liệu.", { shown: PREVIEW_LIMIT, total: report.total })}
                </p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
