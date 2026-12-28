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
import { Users, Building2, Briefcase, Clock, CheckCircle, AlertCircle, ArrowRight } from "lucide-react";
import adminService from "../../../features/admin/adminService";
import Toast from "../../../components/common/Toast";
import PageHeader from "@/components/common/PageHeader";
import StatCard from "@/components/common/StatCard";
import { buttonClasses } from "@/components/common/Button";
import { tx, locale } from "@/i18n";
import { useTheme } from "@/theme";
import Avatar from "@/components/common/Avatar";
import { getFileUrl } from "@/utils/fileUrl";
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
    <div className="space-y-6 pb-12">
      <PageHeader
        title={tx("Trung tâm quản trị")}
        description={tx("Giám sát toàn diện hệ thống tuyển dụng Worklify")}
        actions={
          <>
            <Link to="/admin/reports" className={buttonClasses({ variant: "outline" })}>{tx("Báo cáo & thống kê")}</Link>
            <Link to="/admin/jobs-moderation" className={buttonClasses()}>{tx("Duyệt tin ngay")} <ArrowRight className="w-4 h-4" /></Link>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label={tx("Tổng Ứng viên")} value={isLoading ? "…" : stats?.totalCandidates ?? 0} icon={Users} tone="brand" to="/admin/users"
          hint={tx("{{n}} đơn ứng tuyển / 7 ngày", { n: stats?.newApplicationsLast7Days ?? 0 })}
        />
        <StatCard
          label={tx("Tổng Doanh nghiệp")} value={isLoading ? "…" : stats?.totalCompanies ?? 0} icon={Building2} tone="emerald" to="/admin/company-moderation"
          hint={stats?.pendingCompanies ? tx("{{n}} hồ sơ chờ duyệt", { n: stats.pendingCompanies }) : null}
        />
        <StatCard
          label={tx("Việc làm đang mở")} value={isLoading ? "…" : stats?.activeJobs ?? 0} icon={Briefcase} tone="violet"
          hint={tx("{{n}} tin mới / 7 ngày", { n: stats?.newJobsLast7Days ?? 0 })}
        />
        <StatCard
          label={tx("Tin chờ duyệt")} value={isLoading ? "…" : stats?.pendingJobs ?? 0} icon={Clock} tone="amber" to="/admin/jobs-moderation"
          hint={stats?.pendingJobs ? tx("Cần xử lý gấp") : null}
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
                <th className="px-6 py-4">{tx("Doanh nghiệp")}</th>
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
                      <div className="flex min-w-40 items-center gap-2.5 text-sm font-medium text-slate-700">
                        <Avatar src={job.logoUrl ? getFileUrl(job.logoUrl) : null} name={job.companyName || tx("Nhà tuyển dụng")} size="sm" square />
                        {job.companyName || tx("Nhà tuyển dụng")}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm font-medium text-slate-500">
                      {formatDate(job.createdAt)}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Link
                        to={`/admin/jobs-moderation?jobId=${job.id}`}
                        className={buttonClasses({ variant: "outline", size: "sm" })}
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


// Nhãn + màu cho JobStatus trả về từ backend
const JOB_STATUS_LABELS = {
  ACTIVE: tx("Đang mở"),
  PENDING: tx("Chờ duyệt"),
  EXPIRED: tx("Hết hạn nộp"),
  CLOSED: tx("Đã đóng"),
  REJECTED: tx("Đã từ chối"),
};
const JOB_STATUS_COLORS = { ACTIVE: "#10b981", PENDING: "#f59e0b", EXPIRED: "#6366f1", CLOSED: "#94a3b8", REJECTED: "#ef4444" };
