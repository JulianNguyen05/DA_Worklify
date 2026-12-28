import React, { useState, useEffect } from "react";
import {
  Users,
  Search,
  ShieldAlert,
  ShieldCheck,
  Mail,
  ShieldBan,
  UserX,
} from "lucide-react";
import adminService from "../../../features/admin/adminService";
import Button from "../../../components/common/Button";
import Toast from "../../../components/common/Toast";
import Modal from "../../../components/common/Modal";
import Pagination from "../../../components/common/Pagination";
import { TIER_LABEL, TIER_BADGE_CLASS, formatDate } from "@/features/subscription/planMeta";

const TIER_RANK = { FREE: 0, PRO: 1, PREMIUM: 2 };

/** Admin chọn gói thấp hơn gói trả phí người dùng đang dùng (còn hạn). */
const isPaidDowngrade = (edit) =>
  !!edit?.user?.planExpiresAt
  && new Date(edit.user.planExpiresAt) > new Date()
  && (TIER_RANK[edit.tier] ?? 0) < (TIER_RANK[edit.user.planTier] ?? 0);
import { tx } from "@/i18n";
import { confirmDialog } from '@/components/common/ConfirmDialog';

const PAGE_SIZE = 20;

// Backend trả chữ này khi tài khoản chưa có tên
const NO_NAME = "Chưa cập nhật tên";

export default function UserManagementPage() {
  const [users, setUsers] = useState([]);
  // Phân trang + lọc ở server; page bắt đầu từ 1 như Pagination
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [debouncedSearch, setDebouncedSearch] = useState("");

  // State quản lý bộ lọc
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState("ALL"); // 'ALL', 'CANDIDATE', 'EMPLOYER', 'ADMIN'

  const [isLoading, setIsLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState({ type: null, message: "" });
  // Hộp thoại cấp gói: { user, tier, months }
  const [planEdit, setPlanEdit] = useState(null);
  const [savingPlan, setSavingPlan] = useState(false);

  const handleSavePlan = async () => {
    setSavingPlan(true);
    try {
      await adminService.setUserPlan(planEdit.user.id, planEdit.tier, Number(planEdit.months));
      setStatusMsg({ type: "success", message: tx("Đã cập nhật gói cho {{email}}.", { email: planEdit.user.email }) });
      setPlanEdit(null);
      fetchUsers();
    } catch (err) {
      setStatusMsg({ type: "error", message: err.response?.data?.message || tx("Không cập nhật được gói.") });
    } finally {
      setSavingPlan(false);
    }
  };

  const fetchUsers = async () => {
    setIsLoading(true);
    try {
      const res = await adminService.getUsers(page - 1, PAGE_SIZE, { keyword: debouncedSearch, role: activeTab });
      const data = res.data || {};
      setUsers(data.content || []);
      setTotalPages(data.totalPages || 0);
      setTotalElements(data.totalElements || 0);
    } catch (err) {
      console.error(err);
      setStatusMsg({
        type: "error",
        message: tx("Lỗi khi tải danh sách người dùng."),
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Gõ xong 400ms mới tìm, và quay về trang 1
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(t);
  }, [searchTerm]);

  useEffect(() => {
    fetchUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, debouncedSearch, activeTab]);

  const handleBanUser = async (userId) => {
    if (
      !(await confirmDialog({
        title: tx("Khóa tài khoản"),
        message: tx("Cảnh báo: Hành động này sẽ khóa tài khoản người dùng ngay lập tức. Bạn có chắc chắn?"),
        confirmText: tx("Khóa"),
        danger: true,
      }))
    )
      return;

    try {
      await adminService.banUser(userId);
      setStatusMsg({
        type: "success",
        message: tx("Đã khóa tài khoản thành công."),
      });
      fetchUsers();
    } catch (err) {
      setStatusMsg({ type: "error", message: err.response?.data?.message || tx("Không thể khóa tài khoản này.") });
    }
  };

  const handleUnbanUser = async (userId) => {
    if (!(await confirmDialog({ title: tx("Mở khóa tài khoản"), message: tx("Mở khóa tài khoản này? Người dùng sẽ đăng nhập lại được."), confirmText: tx("Mở khóa") }))) return;
    try {
      await adminService.unbanUser(userId);
      setStatusMsg({ type: "success", message: tx("Đã mở khóa tài khoản.") });
      fetchUsers();
    } catch (err) {
      setStatusMsg({ type: "error", message: err.response?.data?.message || tx("Không thể mở khóa tài khoản này.") });
    }
  };

  const renderRoleBadge = (role) => {
    switch (role) {
      case "ADMIN":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-purple-100 text-purple-700 border border-purple-200">
            <ShieldCheck className="w-3.5 h-3.5" /> {tx("Quản trị viên")}
          </span>
        );
      case "EMPLOYER":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-brand-100 text-brand-700 border border-brand-200">
            <BriefcaseIcon className="w-3.5 h-3.5" /> {tx("Doanh nghiệp")}
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-emerald-100 text-emerald-700 border border-emerald-200">
            <UserIcon className="w-3.5 h-3.5" /> {tx("Ứng viên")}
          </span>
        );
    }
  };

  const renderStatusBadge = (status) => {
    if (status === "BANNED") {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-700">
          <ShieldBan className="w-3 h-3" /> {tx("Đã khóa")}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-700">
        <ShieldCheck className="w-3 h-3" /> {tx("Đang hoạt động")}
      </span>
    );
  };

  const tabs = [
    { id: "ALL", label: tx("Tất cả tài khoản") },
    { id: "CANDIDATE", label: tx("Ứng viên") },
    { id: "EMPLOYER", label: tx("Doanh nghiệp") },
    { id: "ADMIN", label: tx("Quản trị viên") },
  ];

  return (
    <div className="max-w-7xl mx-auto pb-12 space-y-6">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
        <div className="relative z-10">
          <h1 className="font-display text-2xl font-bold text-slate-900 flex items-center gap-3">
            <Users className="w-7 h-7 text-brand-600" />
            {tx("Quản lý Người dùng")}
          </h1>
          <p className="text-slate-500 mt-1 font-medium">
            {tx("Giám sát tài khoản, phân quyền và xử lý vi phạm trên hệ thống.")}
          </p>
        </div>

        {/* Search Bar */}
        <div className="relative z-10 w-full md:w-auto">
          <div className="relative flex items-center">
            <Search className="w-5 h-5 text-slate-400 absolute left-3" />
            <input
              type="text"
              placeholder={tx("Tìm theo Email hoặc Tên...")}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="field-input h-10 w-full pl-10 md:w-80"
            />
          </div>
        </div>
      </div>

      {statusMsg.type && (
        <Toast
          type={statusMsg.type}
          message={statusMsg.message}
          onClose={() => setStatusMsg({ type: null, message: "" })}
        />
      )}

      {/* Tabs Filter Section */}
      <div className="flex overflow-x-auto border-b border-slate-200 custom-scrollbar">
        <div className="flex gap-2 pb-2">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => { setActiveTab(tab.id); setPage(1); }}
              className={`px-5 py-2.5 font-semibold text-sm whitespace-nowrap rounded-xl transition-all duration-200 ${ activeTab === tab.id ? "bg-brand-50 text-brand-700 border border-brand-200 shadow-sm" : "text-slate-500 hover:text-slate-800 hover:bg-slate-50 border border-transparent" }`}
            >
              {tab.label}
              {/* Tổng số kết quả của tab đang chọn (theo bộ lọc hiện tại) */}
              {tab.id === activeTab && !isLoading && (
                <span
                  className={`ml-2 px-2 py-0.5 rounded-full text-xs bg-brand-200 text-brand-800`}
                >
                  {totalElements}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Table Section */}
      <div className="card overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <h3 className="font-bold text-slate-800">
            {activeTab === "ALL"
              ? tx("Danh sách Tất cả")
              : tx("Danh sách {{v0}}", { v0: tabs.find((t) => t.id === activeTab)?.label })}
          </h3>
          <span className="text-xs font-semibold bg-surface border border-slate-200 text-slate-700 px-3 py-1.5 rounded-full shadow-sm">
            {tx("Hiển thị:")} {users.length} / {totalElements} {tx("kết quả")}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface border-b border-slate-100 text-xs uppercase tracking-wider text-slate-400 font-bold">
                <th className="px-6 py-4 w-1/3">{tx("Thông tin định danh")}</th>
                <th className="px-6 py-4">{tx("Phân quyền")}</th>
                <th className="px-6 py-4">{tx("Gói")}</th>
                <th className="px-6 py-4 text-center">{tx("Trạng thái")}</th>
                <th className="px-6 py-4 text-right">{tx("Hành động")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {isLoading ? (
                // Skeleton Loading
                [...Array(5)].map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-slate-100 rounded-full"></div>
                        <div className="space-y-2">
                          <div className="h-4 bg-slate-100 rounded w-32"></div>
                          <div className="h-3 bg-slate-100 rounded w-24"></div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-6 bg-slate-100 rounded-md w-24"></div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-5 bg-slate-100 rounded-full w-20 mx-auto"></div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="h-8 bg-slate-100 rounded-md w-24 ml-auto"></div>
                    </td>
                  </tr>
                ))
              ) : users.length === 0 ? (
                // Empty State
                <tr>
                  <td colSpan="5" className="px-6 py-16 text-center">
                    <div className="flex flex-col items-center">
                      <UserX className="w-12 h-12 text-slate-300 mb-3" />
                      <p className="text-lg font-bold text-slate-600">
                        {tx("Không tìm thấy người dùng phù hợp")}
                      </p>
                      <p className="text-sm text-slate-400">
                        {tx("Vui lòng thay đổi từ khóa hoặc bộ lọc danh mục.")}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                // Render Data
                users.map((user) => (
                  <tr
                    key={user.id}
                    className="hover:bg-brand-50/30 transition-colors group"
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-brand-500 to-cyan-400 text-white flex items-center justify-center font-bold text-sm shadow-sm flex-shrink-0">
                          {(user.fullName || user.email)
                            .charAt(0)
                            .toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 truncate group-hover:text-brand-600 transition-colors">
                            {!user.fullName || user.fullName === NO_NAME ? tx("Chưa cập nhật tên") : user.fullName}
                          </p>
                          <p className="text-xs font-medium text-slate-500 flex items-center gap-1 mt-0.5 truncate">
                            <Mail className="w-3 h-3 flex-shrink-0" />
                            {user.email}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">{renderRoleBadge(user.role)}</td>
                    <td className="px-6 py-4">
                      {user.planTier ? (
                        <div className="flex flex-col items-start gap-1">
                          <span className={`rounded-full border px-2 py-0.5 text-xs font-bold ${TIER_BADGE_CLASS[user.planTier]}`}>
                            {TIER_LABEL[user.planTier]}
                          </span>
                          {user.planExpiresAt && (
                            <span className="text-[11px] text-slate-400">{tx("đến {{date}}", { date: formatDate(user.planExpiresAt) })}</span>
                          )}
                          <button
                            type="button"
                            onClick={() => setPlanEdit({ user, tier: user.planTier === "FREE" ? "PRO" : user.planTier, months: 1 })}
                            className="text-[11px] font-semibold text-brand-600 hover:underline"
                          >
                            {tx("Đổi gói")}
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-center">
                      {renderStatusBadge(user.status)}
                    </td>
                    <td className="px-6 py-4 text-right">
                      {user.status === "BANNED" ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleUnbanUser(user.id)}
                          className="ml-auto text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                        >
                          <ShieldCheck className="w-4 h-4" /> {tx("Mở khóa")}
                        </Button>
                      ) : (
                        <Button
                          variant="danger-outline"
                          size="sm"
                          onClick={() => handleBanUser(user.id)}
                          disabled={user.role === "ADMIN"}
                          className="ml-auto"
                        >
                          <ShieldAlert className="w-4 h-4" /> {tx("Khóa tài khoản")}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination className="my-4" currentPage={page} totalPages={totalPages} onPageChange={setPage} />
      </div>

      <Modal
        isOpen={!!planEdit}
        onClose={() => !savingPlan && setPlanEdit(null)}
        title={tx("Cấp / thu hồi gói")}
        description={planEdit?.user?.email}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setPlanEdit(null)} disabled={savingPlan}>{tx("Huỷ")}</Button>
            <Button onClick={handleSavePlan} isLoading={savingPlan}>{tx("Lưu")}</Button>
          </div>
        }
      >
        {planEdit && (
          <div className="space-y-4 px-5 py-4">
            <div>
              <label htmlFor="plan-tier" className="mb-1 block text-sm font-medium text-slate-700">{tx("Gói")}</label>
              <select
                id="plan-tier"
                value={planEdit.tier}
                onChange={(e) => setPlanEdit((p) => ({ ...p, tier: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="FREE">{tx("Miễn phí (thu hồi gói)")}</option>
                <option value="PRO">Pro</option>
                <option value="PREMIUM">Premium</option>
              </select>
            </div>
            {planEdit.tier !== "FREE" && (
              <div>
                <label htmlFor="plan-months" className="mb-1 block text-sm font-medium text-slate-700">{tx("Số tháng")}</label>
                <input
                  id="plan-months"
                  type="number"
                  min={1}
                  max={36}
                  value={planEdit.months}
                  onChange={(e) => setPlanEdit((p) => ({ ...p, months: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            )}
            <p className="text-xs text-slate-500">
              {tx("Cùng gói đang dùng thì cộng thêm vào hạn hiện tại; lên gói cao hơn thì phần còn lại của gói cũ được quy đổi. Không tạo giao dịch thanh toán.")}
            </p>
            {isPaidDowngrade(planEdit) && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                {tx("Người dùng đang có gói {{plan}} còn hạn đến {{date}}. Hạ hoặc thu hồi gói sẽ làm mất phần thời gian này.", {
                  plan: TIER_LABEL[planEdit.user.planTier], date: formatDate(planEdit.user.planExpiresAt),
                })}
              </p>
            )}
          </div>
        )}
      </Modal>

      {/* CSS cho thanh cuộn ngang của Tabs */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
        .custom-scrollbar::-webkit-scrollbar { height: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: var(--color-slate-200); border-radius: 4px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: var(--color-slate-300); }
      `,
        }}
      />
    </div>
  );
}

// Icon Components
const BriefcaseIcon = (props) => (
  <svg {...props} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
    />
  </svg>
);
const UserIcon = (props) => (
  <svg {...props} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
    />
  </svg>
);
