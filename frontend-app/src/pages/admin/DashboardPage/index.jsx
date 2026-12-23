import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  Area,
  AreaChart,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import {
  Users,
  Building2,
  Briefcase,
  FileText,
  TrendingUp,
  TrendingDown,
  Clock,
  CheckCircle,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import adminService from "../../../features/admin/adminService";
import Toast from "../../../components/common/Toast";
import { tx, locale } from "@/i18n";
import { useTheme } from "@/theme";
import { formatDate } from '@/utils/formatDate';

// Màu lưới/trục của recharts theo giao diện sáng/tối (giá trị đặt thẳng vào thuộc tính SVG)
const CHART_THEME = {
// (khớp slate-100/500/600 của src/index.css và scripts/gen-dark-theme.mjs; chữ trục/chú thích ≥ 4.5:1)
  light: { grid: "#e9edf3", tick: "#56677f", legend: "#45556c" },
  dark: { grid: "#344158", tick: "#a4afc1", legend: "#bcc5d4" },
};
// Tooltip là HTML nên dùng được biến CSS (tự đổi theo giao diện)
const TOOLTIP_STYLE = {
  border: "1px solid var(--color-slate-200)",
  background: "var(--color-surface)",
  color: "var(--color-slate-900)",
  boxShadow: "var(--shadow-raised)",
};


export default function AdminDashboardPage() {
  const chart = CHART_THEME[useTheme().resolved];
  const [stats, setStats] = useState(null);
  const [pendingJobsList, setPendingJobsList] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setIsLoading(true);
        const [statsRes, jobsRes] = await Promise.all([
          adminService.getDashboardStats(),
          adminService.getJobs('PENDING', 0, 5),
        ]);

        setStats(statsRes.data);
        setPendingJobsList(jobsRes.data?.content || []);
      } catch (err) {
        setError(tx("Không thể kết nối đến máy chủ để tải dữ liệu."));
      } finally {
        setIsLoading(false);
      }
    };
    fetchDashboardData();
  }, []);

  // Hoạt động 7 ngày: nhãn trục X là thứ trong tuần theo ngôn ngữ đang chọn
  const activityData = (stats?.activity || []).map((d) => ({
    ...d,
    name: new Date(`${d.date}T00:00:00`).toLocaleDateString(locale, { weekday: "short", day: "2-digit", month: "2-digit" }),
  }));
  // Tin theo trạng thái (bỏ trạng thái 0 tin để vòng tròn không có lát rỗng)
  const pieData = (stats?.jobDistribution || [])
    .map((d) => ({ status: d.name, name: JOB_STATUS_LABELS[d.name] || d.name, value: d.value }))
    .filter((d) => d.value > 0);
  const totalJobs = (stats?.jobDistribution || []).reduce((sum, d) => sum + d.value, 0);

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-[70vh] text-center">
        <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center mb-4">
          <AlertCircle className="w-10 h-10 text-red-500" />
        </div>
        <h2 className="font-display text-2xl font-bold text-slate-800 mb-2">{tx("Đã xảy ra lỗi")}</h2>
        <p className="text-slate-500 mb-6">{error}</p>
        <button
          onClick={() => window.location.reload()}
          className="px-6 py-2.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl font-medium transition-colors shadow-sm"
        >
          {tx("Thử lại")}
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12">
      {/* HEADER SECTION */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">

        <div className="relative z-10">
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
            <ShieldCheck className="w-8 h-8 text-brand-600" />
            {tx("Trung tâm quản trị")}
          </h1>
          <p className="text-slate-500 font-medium mt-1">
            {tx("Giám sát toàn diện hệ thống tuyển dụng Worklify")}
          </p>
        </div>

        <div className="relative z-10 flex gap-3">
          <Link
            to="/admin/reports"
            className="card px-5 py-2.5 text-slate-700 hover:bg-slate-50 font-semibold text-sm transition-all"
          >
            {tx("Báo cáo & thống kê")}
          </Link>
          <Link
            to="/admin/jobs-moderation"
            className="px-5 py-2.5 bg-brand-600 hover:bg-brand-700 text-white font-semibold rounded-xl text-sm transition-all shadow-sm flex items-center gap-2"
          >
            {tx("Duyệt tin ngay")} <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* STATS OVERVIEW CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          isLoading={isLoading}
          title={tx("Tổng Ứng viên")}
          value={stats?.totalCandidates ?? 0}
          trend={tx("{{n}} đơn ứng tuyển / 7 ngày", { n: stats?.newApplicationsLast7Days ?? 0 })}
          isTrendUp={(stats?.newApplicationsLast7Days ?? 0) > 0 ? true : null}
          icon={<Users className="w-6 h-6 text-brand-600" />}
          colorClass="bg-brand-50"
        />
        <StatCard
          isLoading={isLoading}
          title={tx("Tổng Doanh nghiệp")}
          value={stats?.totalCompanies ?? 0}
          trend={stats?.pendingCompanies ? tx("{{n}} hồ sơ chờ duyệt", { n: stats.pendingCompanies }) : null}
          isTrendUp={null}
          icon={<Building2 className="w-6 h-6 text-emerald-600" />}
          colorClass="bg-emerald-50"
        />
        <StatCard
          isLoading={isLoading}
          title={tx("Việc làm đang mở")}
          value={stats?.activeJobs ?? 0}
          trend={tx("{{n}} tin mới / 7 ngày", { n: stats?.newJobsLast7Days ?? 0 })}
          isTrendUp={(stats?.newJobsLast7Days ?? 0) > 0 ? true : null}
          icon={<Briefcase className="w-6 h-6 text-purple-600" />}
          colorClass="bg-purple-50"
        />
        <StatCard
          isLoading={isLoading}
          title={tx("Tin chờ duyệt")}
          value={stats?.pendingJobs ?? 0}
          trend={stats?.pendingJobs ? tx("Cần xử lý gấp") : null}
          isTrendUp={null}
          highlight={(stats?.pendingJobs ?? 0) > 0}
          icon={<Clock className="w-6 h-6 text-amber-600" />}
          colorClass="bg-amber-50"
        />
      </div>

      {/* CHARTS SECTION */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LƯU LƯỢNG SYSTEM (LINE/AREA CHART) */}
        <div className="card lg:col-span-2 p-6">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                {tx("Hoạt động hệ thống")}
              </h3>
              <p className="text-sm text-slate-500">
                {tx("Thống kê lượng tin đăng & ứng tuyển trong 7 ngày qua")}
              </p>
            </div>
          </div>

          <div className="h-72 w-full">
            {isLoading ? (
              <div className="w-full h-full bg-slate-50 animate-pulse rounded-xl" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={activityData}
                  margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="colorJobs" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="colorApps" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke={chart.grid}
                  />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: chart.tick, fontSize: 12 }}
                    dy={10}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: chart.tick, fontSize: 12 }}
                  />
                  <RechartsTooltip
                    contentStyle={{
                      borderRadius: "12px",
                      border: "none",
                      ...TOOLTIP_STYLE,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="jobs"
                    stroke="#6366f1"
                    strokeWidth={3}
                    fillOpacity={1}
                    fill="url(#colorJobs)"
                    name={tx("Tin tuyển dụng")}
                  />
                  <Area
                    type="monotone"
                    dataKey="applications"
                    stroke="#10b981"
                    strokeWidth={3}
                    fillOpacity={1}
                    fill="url(#colorApps)"
                    name={tx("Đơn ứng tuyển")}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* TỶ LỆ TRẠNG THÁI (PIE CHART) */}
        <div className="card p-6 flex flex-col">
          <h3 className="text-lg font-bold text-slate-900 mb-1">
            {tx("Trạng thái công việc")}
          </h3>
          <p className="text-sm text-slate-500 mb-6">
            {tx("Phân bổ tin tuyển dụng toàn sàn")}
          </p>

          <div className="flex-1 min-h-[250px] relative">
            {isLoading ? (
              <div className="w-48 h-48 bg-slate-50 animate-pulse rounded-full mx-auto mt-4" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    innerRadius={70}
                    outerRadius={90}
                    paddingAngle={5}
                    dataKey="value"
                    stroke="none"
                  >
                    {pieData.map((entry) => (
                      <Cell
                        key={entry.status}
                        fill={JOB_STATUS_COLORS[entry.status] || "#94a3b8"}
                      />
                    ))}
                  </Pie>
                  <RechartsTooltip
                    formatter={(value) => [tx("{{n}} tin", { n: value }), tx("Số lượng")]}
                    contentStyle={{
                      borderRadius: "8px",
                      border: "none",
                      ...TOOLTIP_STYLE,
                    }}
                  />
                  <Legend
                    verticalAlign="bottom"
                    height={36}
                    iconType="circle"
                    wrapperStyle={{ fontSize: "13px", paddingTop: "20px" }}
                    // Mặc định recharts tô chữ chú thích bằng màu của lát, nhạt trên nền trắng.
                    formatter={(value) => <span style={{ color: chart.legend }}>{value}</span>}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
            {/* Center Text in Donut */}
            {!isLoading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none pb-8">
                <span className="text-3xl font-bold text-slate-900">
                  {totalJobs}
                </span>
                <span className="text-xs font-medium text-slate-500">
                  {tx("Tổng tin")}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* RECENT PENDING JOBS TABLE */}
      <div className="card overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-amber-100 text-amber-600 rounded-lg">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                {tx("Tin tuyển dụng chờ duyệt")}
              </h3>
              <p className="text-xs font-medium text-slate-500">
                {tx("Cần xác nhận để hiển thị lên hệ thống")}
              </p>
            </div>
          </div>
          <Link
            to="/admin/jobs-moderation"
            className="text-sm font-semibold text-brand-600 hover:text-brand-800 transition-colors"
          >
            {tx("Xem tất cả")}
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface border-b border-slate-100 text-xs uppercase tracking-wider text-slate-400 font-bold">
                <th className="px-6 py-4 w-1/2">{tx("Tiêu đề công việc")}</th>
                <th className="px-6 py-4">{tx("ID Doanh nghiệp")}</th>
                <th className="px-6 py-4">{tx("Ngày đăng")}</th>
                <th className="px-6 py-4 text-right">{tx("Thao tác")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {isLoading ? (
                [...Array(3)].map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-6 py-4">
                      <div className="h-4 bg-slate-100 rounded w-3/4"></div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-4 bg-slate-100 rounded w-1/2"></div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-4 bg-slate-100 rounded w-1/2"></div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-8 bg-slate-100 rounded w-20 ml-auto"></div>
                    </td>
                  </tr>
                ))
              ) : pendingJobsList.length === 0 ? (
                <tr>
                  <td colSpan="4" className="px-6 py-12 text-center">
                    <div className="flex flex-col items-center justify-center">
                      <CheckCircle className="w-12 h-12 text-emerald-300 mb-3" />
                      <p className="text-slate-600 font-medium text-lg">
                        {tx("Tuyệt vời!")}
                      </p>
                      <p className="text-slate-400 text-sm">
                        {tx("Không còn tin tuyển dụng nào đang chờ duyệt.")}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                pendingJobsList.map((job) => (
                  <tr
                    key={job.id}
                    className="hover:bg-brand-50/30 transition-colors group"
                  >
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-900 group-hover:text-brand-700 transition-colors">
                        {job.title}
                      </div>
                      <div className="text-xs text-slate-500 mt-1">
                        {job.location || tx("Chưa cập nhật địa điểm")}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
                        {job.companyId}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm font-medium text-slate-500">
                      {formatDate(job.createdAt)}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Link
                        to={`/admin/jobs-moderation?jobId=${job.id}`}
                        className="card inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-brand-600 hover:bg-brand-50 hover:border-brand-200 transition-all"
                      >
                        {tx("Kiểm duyệt")}
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────
// SUB-COMPONENTS
// ──────────────────────────────────────────────

const StatCard = ({
  title,
  value,
  icon,
  colorClass,
  trend,
  isTrendUp,
  highlight,
  isLoading,
}) => (
  <div
    className={`p-6 rounded-3xl border transition-all duration-300 hover:shadow-md relative overflow-hidden group ${highlight ? "bg-amber-50 border-amber-200 shadow-sm" : "bg-surface border-slate-100"}`}
  >
    {highlight && (
      <div className="absolute top-0 right-0 w-2 h-full bg-amber-400" />
    )}

    <div className="flex justify-between items-start mb-4">
      <div
        className={`w-12 h-12 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110 ${colorClass}`}
      >
        {icon}
      </div>
      {trend && (
        <span
          className={`text-xs font-bold px-2 py-1 rounded-full flex items-center gap-1 ${ isTrendUp === true ? "text-emerald-700 bg-emerald-100" : isTrendUp === false ? "text-rose-700 bg-rose-100" : "text-amber-700 bg-amber-100/50" }`}
        >
          {isTrendUp === true && <TrendingUp className="w-3 h-3" />}
          {isTrendUp === false && <TrendingDown className="w-3 h-3" />}
          {trend}
        </span>
      )}
    </div>

    <div>
      {isLoading ? (
        <div className="h-8 w-24 bg-slate-100 animate-pulse rounded-md mb-2" />
      ) : (
        <h3 className="text-3xl font-bold text-slate-900 tracking-tight">
          {value}
        </h3>
      )}
      <p className="text-sm font-semibold text-slate-500 mt-1">{title}</p>
    </div>
  </div>
);

// Nhãn + màu cho JobStatus trả về từ backend
const JOB_STATUS_LABELS = {
  ACTIVE: tx("Đang mở"),
  PENDING: tx("Chờ duyệt"),
  EXPIRED: tx("Hết hạn nộp"),
  CLOSED: tx("Đã đóng"),
  REJECTED: tx("Đã từ chối"),
};
const JOB_STATUS_COLORS = { ACTIVE: "#10b981", PENDING: "#f59e0b", EXPIRED: "#6366f1", CLOSED: "#94a3b8", REJECTED: "#ef4444" };
