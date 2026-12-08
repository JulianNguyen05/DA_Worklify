import React, { useCallback, useEffect, useState } from "react";
import { Check, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import Button from "../../../components/common/Button";
import Toast from "../../../components/common/Toast";
import adminService from "../../../features/admin/adminService";
import { useSearchParams } from "react-router-dom";
import { tx } from "@/i18n";
import SuggestionsTab from "./SuggestionsTab";

// Danh mục dùng chung mà ứng viên chọn khi khai báo hồ sơ (bảng reference_values),
// cùng tab duyệt đề xuất thêm mới của ứng viên (?tab=suggestions, route cũ /admin/suggestions chuyển về đây)
const SUGGESTIONS_TAB = "suggestions";
const TABS = [
  { value: "SKILL", label: tx("Kỹ năng") },
  { value: "LANGUAGE", label: tx("Ngôn ngữ") },
  { value: SUGGESTIONS_TAB, label: tx("Đề xuất của ứng viên") },
];

export default function CategoryManagementPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const isSuggestionsTab = searchParams.get("tab") === SUGGESTIONS_TAB;
  const [pendingCount, setPendingCount] = useState(0);
  const [type, setType] = useState("SKILL");
  const [keyword, setKeyword] = useState("");
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [editing, setEditing] = useState(null); // { id, name }
  const [busyId, setBusyId] = useState(null);
  const [statusMsg, setStatusMsg] = useState({ type: null, message: "" });

  const showError = (err, fallback) =>
    setStatusMsg({ type: "error", message: err.response?.data?.message || fallback });

  const loadPendingCount = useCallback(() => {
    adminService.getSuggestions("PENDING")
      .then((res) => setPendingCount((res?.data || []).length))
      .catch(() => setPendingCount(0));
  }, []);

  useEffect(() => { loadPendingCount(); }, [loadPendingCount]);

  const load = useCallback(async () => {
    if (isSuggestionsTab) return;
    setIsLoading(true);
    try {
      const res = await adminService.getReferenceValues(type, keyword.trim());
      setItems(res.data || []);
    } catch (err) {
      showError(err, tx("Không tải được danh mục."));
    } finally {
      setIsLoading(false);
    }
  }, [type, keyword, isSuggestionsTab]);

  // Gõ tìm kiếm: chờ người dùng ngừng gõ một chút rồi mới gọi API
  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [load]);

  const switchTab = (value) => {
    setStatusMsg({ type: null, message: "" });
    if (value === SUGGESTIONS_TAB) {
      setSearchParams({ tab: SUGGESTIONS_TAB });
      return;
    }
    setSearchParams({});
    setType(value);
    setKeyword("");
    setEditing(null);
    setStatusMsg({ type: null, message: "" });
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setIsAdding(true);
    try {
      await adminService.createReferenceValue(type, newName.trim());
      setStatusMsg({ type: "success", message: tx("Đã thêm \"{{name}}\".", { name: newName.trim() }) });
      setNewName("");
      load();
    } catch (err) {
      showError(err, tx("Thêm thất bại."));
    } finally {
      setIsAdding(false);
    }
  };

  const handleRename = async () => {
    if (!editing?.name.trim()) return;
    setBusyId(editing.id);
    try {
      await adminService.renameReferenceValue(editing.id, editing.name.trim());
      setStatusMsg({ type: "success", message: tx("Đã đổi tên.") });
      setEditing(null);
      load();
    } catch (err) {
      showError(err, tx("Đổi tên thất bại."));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(tx("Xóa \"{{name}}\" khỏi danh mục?", { name: item.name }))) return;
    setBusyId(item.id);
    try {
      await adminService.deleteReferenceValue(item.id);
      setStatusMsg({ type: "success", message: tx("Đã xóa \"{{name}}\".", { name: item.name }) });
      setItems((prev) => prev.filter((i) => i.id !== item.id));
    } catch (err) {
      showError(err, tx("Xóa thất bại."));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
          {tx("Quản lý danh mục")}
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          {tx("Kỹ năng và ngôn ngữ mà ứng viên chọn khi khai báo hồ sơ. Đổi tên sẽ áp dụng cho mọi hồ sơ đang dùng; chỉ xóa được giá trị chưa có hồ sơ nào dùng. Giá trị chưa có do ứng viên đề xuất nằm ở tab \"Đề xuất của ứng viên\".")}
        </p>
      </div>

      {statusMsg.type && (
        <Toast
          type={statusMsg.type}
          message={statusMsg.message}
          onClose={() => setStatusMsg({ type: null, message: "" })}
        />
      )}

      <div className="card p-2 inline-flex gap-1">
        {TABS.map((tab) => (
          <button
            key={tab.value}
            onClick={() => switchTab(tab.value)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all inline-flex items-center gap-2 ${(isSuggestionsTab ? tab.value === SUGGESTIONS_TAB : type === tab.value) ? "bg-brand-600 text-white" : "text-slate-500 hover:bg-slate-50"}`}
          >
            {tab.label}
            {tab.value === SUGGESTIONS_TAB && pendingCount > 0 && (
              <span
                className="min-w-5 px-1.5 rounded-full bg-amber-400 text-[11px] font-bold leading-5 text-slate-900"
                title={tx("{{count}} đề xuất chờ duyệt", { count: pendingCount })}
              >
                {pendingCount}
              </span>
            )}
          </button>
        ))}
      </div>

      {isSuggestionsTab ? (
        <div className="card p-5">
          <SuggestionsTab onChanged={loadPendingCount} />
        </div>
      ) : (
      <div className="card p-5 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder={tx("Tìm theo tên...")}
              className="w-full border border-slate-300 rounded-lg pl-9 pr-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-100"
            />
          </div>
          <form onSubmit={handleAdd} className="flex gap-2 md:w-[420px]">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              maxLength={255}
              placeholder={type === "SKILL" ? tx("Tên kỹ năng mới") : tx("Tên ngôn ngữ mới")}
              className="flex-1 border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-100"
            />
            <Button type="submit" isLoading={isAdding} disabled={!newName.trim()} className="flex items-center gap-1">
              <Plus className="w-4 h-4" /> {tx("Thêm")}
            </Button>
          </form>
        </div>

        <div className="border border-slate-100 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-left">
              <tr>
                <th className="px-4 py-3 font-semibold">{tx("Tên")}</th>
                <th className="px-4 py-3 font-semibold w-40">{tx("Số hồ sơ đang dùng")}</th>
                <th className="px-4 py-3 font-semibold w-32 text-right">{tx("Hành động")}</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={3} className="px-4 py-10 text-center text-slate-400">{tx("Đang tải...")}</td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-4 py-10 text-center text-slate-400">
                    {keyword ? tx("Không tìm thấy giá trị phù hợp.") : tx("Danh mục đang trống.")}
                  </td>
                </tr>
              ) : (
                items.map((item) => {
                  const isEditing = editing?.id === item.id;
                  const busy = busyId === item.id;
                  return (
                    <tr key={item.id} className="border-t border-slate-100 hover:bg-slate-50/60">
                      <td className="px-4 py-2.5">
                        {isEditing ? (
                          <input
                            autoFocus
                            value={editing.name}
                            maxLength={255}
                            onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleRename();
                              if (e.key === "Escape") setEditing(null);
                            }}
                            className="w-full border border-brand-300 rounded-lg px-2 py-1 text-sm outline-none focus:ring-1 focus:ring-brand-100"
                          />
                        ) : (
                          <span className="font-medium text-slate-800">{item.name}</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600">{item.usageCount}</td>
                      <td className="px-4 py-2.5">
                        <div className="flex justify-end gap-1">
                          {isEditing ? (
                            <>
                              <button
                                onClick={handleRename}
                                disabled={busy}
                                title={tx("Lưu")}
                                className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 disabled:opacity-50"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setEditing(null)}
                                title={tx("Hủy")}
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                onClick={() => setEditing({ id: item.id, name: item.name })}
                                title={tx("Đổi tên")}
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-brand-600"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleDelete(item)}
                                disabled={busy || item.usageCount > 0}
                                title={item.usageCount > 0
                                  ? tx("Đang có hồ sơ dùng, không thể xóa")
                                  : tx("Xóa")}
                                className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 disabled:opacity-30 disabled:hover:bg-transparent"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {!isLoading && items.length > 0 && (
          <p className="text-xs text-slate-400">{tx("{{count}} giá trị", { count: items.length })}</p>
        )}
      </div>
      )}
    </div>
  );
}
