import React, { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Briefcase, FileText, Minus, UserPlus, Wallet } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import Card, { CardBody, CardHeader } from '@/components/common/Card';
import { industryLabel } from '@/components/shared/jobLabels';
import { formatDay } from '@/features/calendar/calendarDates';
import { TIER_LABEL, formatVnd } from '@/features/subscription/planMeta';
import { useTheme } from '@/theme';
import { cn } from '@/utils/cn';
import { locale, tx } from '@/i18n';
import { changePercent } from './reportPeriods';

const number = (n) => new Intl.NumberFormat(locale).format(n);
const compact = (n) => new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(n);
// Ngày là chuỗi yyyy-MM-dd; vi-VN của Intl viết "25-10" nên tự ghép cho khớp dd/MM ở mọi trang
const shortDay = (day) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;
const fullDay = (day) => `${shortDay(day)}/${day.slice(0, 4)}`;
const percent = (part, total) => (total ? Math.round((part / total) * 100) : 0);

const METRICS = [
  { key: 'users', label: tx("Tài khoản mới"), icon: UserPlus, format: number },
  { key: 'jobs', label: tx("Tin đăng mới"), icon: Briefcase, format: number },
  { key: 'applications', label: tx("Đơn ứng tuyển"), icon: FileText, format: number },
  { key: 'revenue', label: tx("Doanh thu"), icon: Wallet, format: formatVnd },
];

const INTERVAL_LABEL = { DAY: tx("Theo ngày"), WEEK: tx("Theo tuần"), MONTH: tx("Theo tháng") };

// Thuộc tính SVG của recharts không nhận biến CSS chắc chắn nên chọn màu theo giao diện
const CHART = {
  light: { bar: '#2563eb', grid: '#e9edf3', tick: '#56677f', cursor: 'rgba(100,116,139,0.10)' },
  dark: { bar: '#3b82f6', grid: '#344158', tick: '#a4afc1', cursor: 'rgba(148,163,184,0.12)' },
};

function Change({ current, previous }) {
  const change = changePercent(current, previous);
  if (change === null) {
    return <span className="text-slate-500">{current ? tx("Kỳ trước chưa có") : tx("Chưa có dữ liệu")}</span>;
  }
  // Kỳ trước quá nhỏ thì phần trăm lên tới hàng nghìn, nói "gấp mấy lần" dễ hiểu hơn
  const huge = change >= 1000;
  const Icon = change > 0 ? ArrowUpRight : change < 0 ? ArrowDownRight : Minus;
  return (
    <span className="flex flex-wrap items-center gap-x-1.5">
      <span className={cn('inline-flex items-center gap-0.5 font-semibold',
        change > 0 ? 'text-emerald-700' : change < 0 ? 'text-rose-700' : 'text-slate-600')}>
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {huge ? tx("Gấp {{n}} lần", { n: number(Math.round(current / previous)) }) : `${change > 0 ? '+' : ''}${change}%`}
      </span>
      <span className="text-slate-500">{tx("so với kỳ trước")}</span>
    </span>
  );
}

/** Ô số liệu, bấm vào thì biểu đồ chuyển sang chỉ số đó. */
function MetricTile({ metric, overview, active, onSelect }) {
  const Icon = metric.icon;
  return (
    <button type="button" aria-pressed={active} onClick={onSelect}
      className={cn('card flex flex-col p-4 text-left transition-colors focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/30 sm:p-5',
        active ? 'border-brand-500 ring-1 ring-brand-500' : 'hover:border-slate-300')}>
      <span className="flex items-center gap-2 text-sm font-medium text-slate-600">
        <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-brand-600' : 'text-slate-400')} aria-hidden="true" /> {metric.label}
      </span>
      <span className="mt-2 block font-display text-lg font-bold tracking-tight text-slate-900 min-[400px]:text-xl sm:text-2xl">
        {metric.format(overview.totals[metric.key])}
      </span>
      <span className="mt-1 block text-xs">
        <Change current={overview.totals[metric.key]} previous={overview.previous[metric.key]} />
      </span>
    </button>
  );
}

function bucketName(bucket, interval) {
  if (interval === 'DAY') return `${formatDay(bucket.from, locale, { weekday: 'long' })}, ${fullDay(bucket.from)}`;
  return `${shortDay(bucket.from)} – ${fullDay(bucket.to)}`;
}

function BucketTooltip({ active, payload, metric, interval }) {
  if (!active || !payload?.length) return null;
  const bucket = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-200 bg-surface px-3 py-2 text-xs shadow-raised">
      <p className="text-slate-500 first-letter:uppercase">{bucketName(bucket, interval)}</p>
      <p className="mt-0.5 text-sm font-semibold text-slate-900">{metric.format(bucket[metric.key])}</p>
    </div>
  );
}

function MetricChart({ overview, metric }) {
  const colors = CHART[useTheme().resolved];
  const { interval } = overview;
  const data = overview.buckets.map((b) => ({
    ...b,
    name: interval === 'MONTH' ? fullDay(b.from).slice(3) : shortDay(b.from),
  }));
  const empty = overview.totals[metric.key] === 0;
  return (
    <Card>
      <CardHeader title={metric.label} description={INTERVAL_LABEL[interval]} />
      <div className="h-64 px-2 py-4 sm:px-4">
        {empty ? (
          <p className="flex h-full items-center justify-center text-sm text-slate-500">{tx("Không có dữ liệu trong khoảng thời gian này.")}</p>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={colors.grid} />
              <XAxis dataKey="name" axisLine={{ stroke: colors.grid }} tickLine={false} minTickGap={16}
                tick={{ fill: colors.tick, fontSize: 12 }} />
              <YAxis axisLine={false} tickLine={false} allowDecimals={false} width={56} tickFormatter={compact}
                tick={{ fill: colors.tick, fontSize: 12 }} />
              <Tooltip cursor={{ fill: colors.cursor }} content={<BucketTooltip metric={metric} interval={interval} />} />
              <Bar dataKey={metric.key} name={metric.label} fill={colors.bar} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </Card>
  );
}

/** Thanh ngang: tên, số ở cuối dòng, độ dài so với `max`. */
function BarRows({ rows, max }) {
  return (
    <ul className="space-y-3.5">
      {rows.map((row) => (
        <li key={row.key}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 break-words text-slate-700">{row.name}</span>
            <span className="shrink-0 font-semibold tabular-nums text-slate-900">{row.value}</span>
          </div>
          <div className="mt-1.5 h-2 rounded-r-full bg-slate-100">
            <div className="h-2 bar-in rounded-r-full bg-brand-600" style={{ width: `${max ? (row.amount / max) * 100 : 0}%` }} />
          </div>
          {row.note && <p className="mt-1 text-xs text-slate-500">{row.note}</p>}
        </li>
      ))}
    </ul>
  );
}

function Panel({ title, description, rows, max, empty }) {
  return (
    <Card>
      <CardHeader title={title} description={description} />
      <CardBody>
        {rows.length > 0 ? <BarRows rows={rows} max={max} /> : <p className="py-4 text-center text-sm text-slate-500">{empty}</p>}
      </CardBody>
    </Card>
  );
}

const ranked = (items, name) => items.map((item, i) => ({
  key: item.name ?? `none-${i}`, name: name(item.name), value: number(item.value), amount: item.value,
}));

/** Phần tổng quan của trang báo cáo: số liệu, biểu đồ và các bảng xếp hạng của một khoảng ngày. */
export default function ReportOverview({ overview }) {
  const [metricKey, setMetricKey] = useState('applications');
  const metric = METRICS.find((m) => m.key === metricKey);
  const progress = overview.applicationProgress;
  const progressRows = [
    { key: 'viewed', name: tx("Nhà tuyển dụng đã xem"), count: progress.viewed },
    { key: 'interviewed', name: tx("Được mời phỏng vấn"), count: progress.interviewed },
    { key: 'accepted', name: tx("Được nhận"), count: progress.accepted },
    { key: 'rejected', name: tx("Bị từ chối"), count: progress.rejected },
  ].map((r) => ({
    ...r,
    amount: r.count,
    value: `${percent(r.count, progress.total)}%`,
    note: tx("{{n}}/{{total}} đơn", { n: number(r.count), total: number(progress.total) }),
  }));
  const revenueRows = overview.revenueByPlan.map((r) => ({
    key: `${r.role}-${r.tier}`,
    name: `${TIER_LABEL[r.tier] || r.tier} · ${r.role === 'EMPLOYER' ? tx("Nhà tuyển dụng") : tx("Ứng viên")}`,
    value: formatVnd(r.amount),
    amount: r.amount,
    note: tx("{{n}} giao dịch", { n: number(r.payments) }),
  }));
  const noApplications = tx("Chưa có đơn ứng tuyển trong khoảng thời gian này.");

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {METRICS.map((m) => (
          <MetricTile key={m.key} metric={m} overview={overview} active={m.key === metricKey} onSelect={() => setMetricKey(m.key)} />
        ))}
      </div>
      <p className="text-xs text-slate-500">
        {tx("Kỳ trước: {{from}} – {{to}}. Bấm vào một ô để xem biểu đồ của chỉ số đó.", {
          from: shortDay(overview.previousFrom), to: shortDay(overview.previousTo),
        })}
      </p>
      <MetricChart overview={overview} metric={metric} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title={tx("Hiệu quả tuyển dụng")} max={progress.total} empty={noApplications}
          rows={progress.total > 0 ? progressRows : []}
          description={progress.withdrawn > 0
            ? tx("Đơn nộp trong kỳ đã đi tới đâu, không tính {{n}} đơn ứng viên tự rút.", { n: number(progress.withdrawn) })
            : tx("Đơn nộp trong kỳ đã đi tới đâu.")} />
        <Panel title={tx("Doanh thu theo gói")} description={tx("Giao dịch đã thanh toán, không gồm gói do quản trị viên cấp.")}
          rows={revenueRows} max={Math.max(...revenueRows.map((r) => r.amount), 0)}
          empty={tx("Chưa có giao dịch nào trong khoảng thời gian này.")} />
        <Panel title={tx("Công ty nhận nhiều đơn nhất")} rows={ranked(overview.topCompanies, (n) => n)}
          max={overview.topCompanies[0]?.value} empty={noApplications} />
        <Panel title={tx("Lĩnh vực nhận nhiều đơn nhất")} rows={ranked(overview.topIndustries, (n) => industryLabel(n) || tx("Chưa phân loại"))}
          max={overview.topIndustries[0]?.value} empty={noApplications} />
      </div>
    </div>
  );
}
