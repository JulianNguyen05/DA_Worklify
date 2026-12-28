import React, { useEffect, useMemo, useState } from "react";
import { FileDown, Printer, BarChart3 } from "lucide-react";
import Button from "../../../components/common/Button";
import Input from "../../../components/common/Input";
import Card, { CardHeader } from "../../../components/common/Card";
import { Skeleton } from "../../../components/common/Spinner";
import Tabs from "../../../components/common/Tabs";
import Toast from "../../../components/common/Toast";
import PageHeader from "../../../components/common/PageHeader";
import { JOB_STATUS, APP_STATUS } from "../../../components/shared/StatusBadges";
import adminService from "../../../features/admin/adminService";
import { cn } from "@/utils/cn";
import { tx, locale } from "@/i18n";
import { WORK_TYPE_LABEL } from "@/components/shared/jobLabels";
import { toCsv, downloadCsv, openPrintableReport } from "./reportExport";
import { formatDate, formatDateTime as formatDateTimeShared } from '@/utils/formatDate';
import { TIER_LABEL, formatVnd } from "@/features/subscription/planMeta";
import ReportOverview from "./ReportOverview";
import { PRESETS, presetRange } from "./reportPeriods";

const ROLE_LABEL = { CANDIDATE: tx("Ứng viên"), EMPLOYER: tx("Nhà tuyển dụng"), ADMIN: tx("Quản trị viên") };
const USER_STATUS_LABEL = { ACTIVE: tx("Đang hoạt động"), BANNED: tx("Bị khoá"), INACTIVE: tx("Chưa kích hoạt") };

const formatDateTime = (v) => formatDateTimeShared(v);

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
  REVENUE: {
    label: tx("Doanh thu"),
    // Mọi dòng đều đã thanh toán nên thay phần đếm theo trạng thái bằng tổng tiền. Cột tiền xuất số để Excel cộng được
    summary: (report) => [`${tx("Tổng tiền")}: ${formatVnd(report.rows.reduce((sum, r) => sum + r.amount, 0))}`],
    columns: [
      { key: "id", label: tx("Mã giao dịch") },
      { key: "email", label: tx("Email") },
      { key: "name", label: tx("Tên") },
      { key: "role", label: tx("Vai trò"), format: (v) => ROLE_LABEL[v] || v },
      { key: "tier", label: tx("Gói"), format: (v) => TIER_LABEL[v] || v },
      { key: "months", label: tx("Số tháng") },
      { key: "amount", label: tx("Số tiền (VNĐ)"), align: "right", preview: (v) => formatVnd(v) },
      { key: "paidAt", label: tx("Ngày thanh toán"), format: formatDateTime },
    ],
  },
};

const PREVIEW_LIMIT = 100;

const REPORT_TABS = Object.entries(REPORTS).map(([value, r]) => ({ value, label: r.label }));

/**
 * Gọi API theo khoá (khoảng ngày, loại báo cáo): đổi khoá khi lượt trước chưa xong thì bỏ kết quả cũ,
 * giữ dữ liệu đang hiện trong lúc tải để trang không nhấp nháy.
 */
function useLoad(key, load) {
  const [state, setState] = useState({ key: null, data: null, error: "" });
  const [attempt, setAttempt] = useState(0);
  const fullKey = `${key}#${attempt}`;
  useEffect(() => {
    let stale = false;
    load()
      .then((res) => !stale && setState({ key: fullKey, data: res.data, error: "" }))
      .catch((err) => !stale && setState({
        key: fullKey, data: null, error: err.response?.data?.message || tx("Không tải được báo cáo."),
      }));
    return () => { stale = true; };
    // load chỉ phụ thuộc vào key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fullKey]);
  return { ...state, loading: state.key !== fullKey, retry: () => setAttempt((n) => n + 1) };
}

function LoadError({ message, onRetry }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <Toast type="error" message={message} className="flex-1" />
      <Button size="sm" variant="outline" onClick={onRetry}>{tx("Thử lại")}</Button>
    </div>
  );
}

/** Chọn khoảng ngày cho cả trang: nút chọn nhanh, hoặc nhập ngày rồi bấm Áp dụng. */
function PeriodPicker({ period, onChange }) {
  const [draft, setDraft] = useState(period);
  const today = presetRange("7D").to;
  const pick = (value) => {
    const next = { preset: value, ...presetRange(value) };
    setDraft(next);
    onChange(next);
  };
  const applyCustom = (e) => {
    e.preventDefault();
    onChange({ preset: null, from: draft.from, to: draft.to });
  };
  const changed = draft.from !== period.from || draft.to !== period.to;
  return (
    <Card className="flex flex-col gap-4 p-4 xl:flex-row xl:items-end xl:justify-between">
      <Tabs variant="pills" items={PRESETS} value={period.preset} onChange={pick} className="self-start xl:self-end" />
      <form onSubmit={applyCustom} className="grid grid-cols-2 gap-3 sm:flex sm:items-end">
        <Input label={tx("Từ ngày")} type="date" name="from" value={draft.from} max={draft.to || today}
          onChange={(e) => setDraft({ ...draft, from: e.target.value })} required />
        <Input label={tx("Đến ngày")} type="date" name="to" value={draft.to} min={draft.from} max={today}
          onChange={(e) => setDraft({ ...draft, to: e.target.value })} required />
        <Button type="submit" variant="outline" disabled={!changed} className="col-span-2">{tx("Áp dụng")}</Button>
      </form>
    </Card>
  );
}

/** Danh sách chi tiết của một loại báo cáo, tải CSV hoặc in ra PDF. */
function ReportDetails({ period }) {
  const [type, setType] = useState("APPLICATIONS");
  const [printError, setPrintError] = useState("");
  const { data, loading, error, retry } = useLoad(`${type}/${period.from}/${period.to}`,
    () => adminService.getReport(type, period.from, period.to));
  // Vừa đổi loại báo cáo thì dữ liệu cũ không khớp cột mới
  const report = data?.type === type ? data : null;
  const config = REPORTS[type];

  // Dòng đã định dạng (nhãn tiếng Việt/Anh, ngày giờ) dùng chung cho CSV và bản in
  const formattedRows = useMemo(() => {
    if (!report) return [];
    return report.rows.map((row) => REPORTS[report.type].columns.map((c) => {
      const value = row[c.key];
      return c.format ? c.format(value) : value ?? "";
    }));
  }, [report]);

  const headers = config.columns.map((c) => c.label);
  const title = report ? `${config.label} (${formatDate(report.from)} – ${formatDate(report.to)})` : "";
  const summary = report
    ? [
        `${tx("Tổng")}: ${report.total}`,
        ...(config.summary?.(report)
          ?? Object.entries(report.byStatus).map(([s, n]) => `${config.statusLabel[s] || s}: ${n}`)),
      ]
    : [];
  const nothing = loading || !report || report.total === 0;

  return (
    <Card>
      <CardHeader title={tx("Danh sách chi tiết")} description={tx("Xem trước rồi tải CSV (mở bằng Excel) hoặc in ra PDF.")} />
      <div className="space-y-4 p-5">
        <Tabs items={REPORT_TABS} value={type} onChange={setType} />
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            {summary.map((s) => (
              <span key={s} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">{s}</span>
            ))}
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button variant="secondary" size="sm" disabled={nothing}
              onClick={() => downloadCsv(`worklify-${type.toLowerCase()}-${report.from}_${report.to}.csv`, toCsv(headers, formattedRows))}>
              <FileDown className="h-4 w-4" /> {tx("Tải CSV (Excel)")}
            </Button>
            <Button variant="secondary" size="sm" disabled={nothing}
              onClick={() => {
                const ok = openPrintableReport({ title, summary, headers, rows: formattedRows, lang: locale });
                setPrintError(ok ? "" : tx("Trình duyệt đã chặn cửa sổ in, hãy cho phép cửa sổ bật lên rồi thử lại."));
              }}>
              <Printer className="h-4 w-4" /> {tx("In / Lưu PDF")}
            </Button>
          </div>
        </div>
        {printError && <Toast type="error" message={printError} />}

        {error && !loading ? <LoadError message={error} onRetry={retry} />
          : !report ? <Skeleton className="h-40 w-full" />
          : report.total === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">{tx("Không có dữ liệu trong khoảng thời gian này.")}</p>
          ) : (
            <div aria-busy={loading} className={loading ? "opacity-60" : undefined}>
              <div className="max-h-[480px] overflow-auto rounded-lg border border-slate-200">
                <table className="min-w-full text-sm">
                  <thead className="sticky top-0 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                    <tr>{config.columns.map((c) => <th key={c.key} className={cn("whitespace-nowrap px-3 py-2 font-semibold", c.align === "right" && "text-right")}>{c.label}</th>)}</tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {formattedRows.slice(0, PREVIEW_LIMIT).map((row, i) => (
                      <tr key={report.rows[i].id ?? i} className="hover:bg-slate-50">
                        {config.columns.map((c, j) => (
                          <td key={c.key} className={cn("px-3 py-2 text-slate-700", c.format && "whitespace-nowrap", c.align === "right" && "whitespace-nowrap text-right tabular-nums")}>
                            {String(c.preview ? c.preview(row[j]) : row[j])}
                          </td>
                        ))}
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
            </div>
          )}
      </div>
    </Card>
  );
}

/** Báo cáo & thống kê: số liệu tổng hợp của khoảng ngày đang chọn, bên dưới là danh sách chi tiết để xuất file. */
export default function ReportExportPage() {
  const [period, setPeriod] = useState(() => ({ preset: "30D", ...presetRange("30D") }));
  const overview = useLoad(`${period.from}/${period.to}`, () => adminService.getReportOverview(period.from, period.to));

  return (
    <div className="space-y-5">
      <PageHeader
        icon={BarChart3}
        title={tx("Báo cáo & thống kê")}
        description={tx("Tài khoản, tin tuyển dụng, đơn ứng tuyển và doanh thu theo khoảng thời gian.")}
      />
      <PeriodPicker period={period} onChange={setPeriod} />
      {overview.error && !overview.loading ? <LoadError message={overview.error} onRetry={overview.retry} />
        : !overview.data ? <Skeleton className="h-96 w-full" />
        : (
          <div aria-busy={overview.loading} className={overview.loading ? "opacity-60" : undefined}>
            <ReportOverview overview={overview.data} />
          </div>
        )}
      <ReportDetails period={period} />
    </div>
  );
}
