// src/pages/admin/SuggestionModerationPage/index.jsx
import React, { useState, useEffect, useCallback } from "react";
import { Check, X } from "lucide-react";
import Table from "../../../components/common/Table";
import Badge from "../../../components/common/Badge";
import Pagination from "../../../components/common/Pagination";
import Modal from "../../../components/common/Modal";
import Button from "../../../components/common/Button";
import Toast from "../../../components/common/Toast";
import adminService from "../../../features/admin/adminService";
import { tx } from "@/i18n";
import { confirmDialog } from '@/components/common/ConfirmDialog';
import { formatDateTime as formatDateTimeShared } from '@/utils/formatDate';

const PAGE_SIZE = 10;

const STATUS_TABS = [
  { value: "PENDING", label: tx("Chờ duyệt") },
  { value: "APPROVED", label: tx("Đã duyệt") },
  { value: "REJECTED", label: tx("Đã từ chối") },
];

const STATUS_BADGE = {
  PENDING: "warning",
  APPROVED: "success",
  REJECTED: "danger",
};
const STATUS_LABEL = {
  PENDING: tx("Chờ duyệt"),
  APPROVED: tx("Đã duyệt"),
  REJECTED: tx("Đã từ chối"),
};

const REQUEST_TYPE_BADGE = {
  CREATE: "primary",
  EDIT: "warning",
  DELETE: "danger",
};
const REQUEST_TYPE_LABEL = { CREATE: tx("Thêm mới"), EDIT: tx("Sửa"), DELETE: tx("Xóa") };
const TYPE_LABEL = { SKILL: tx("Kỹ năng"), LANGUAGE: tx("Ngôn ngữ") };

// Kỹ năng ứng viên đã tự thêm (hậu kiểm): đã nằm trong danh mục và đang được dùng.
// Duyệt = giữ lại; từ chối = gộp vào kỹ năng có sẵn hoặc gỡ khỏi các hồ sơ.
const isAdded = (s) => s.requestType === "CREATE" && s.targetReferenceValueId != null;

const formatDateTime = (iso) => formatDateTimeShared(iso, "—");

const SuggestionModerationPage = () => {
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [suggestions, setSuggestions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [toast, setToast] = useState({
    show: false,
    message: "",
    type: "info",
  });
  const [processingId, setProcessingId] = useState(null); // suggestionId đang gọi API duyệt/từ chối
  const [rejectTarget, setRejectTarget] = useState(null); // suggestion đang mở modal từ chối
  const [reviewNote, setReviewNote] = useState("");
  const [replaceKeyword, setReplaceKeyword] = useState("");
  const [replaceOptions, setReplaceOptions] = useState([]);
  const [replaceWith, setReplaceWith] = useState(null); // { id, name } kỹ năng thay thế

  // Tìm kỹ năng thay thế khi đang mở modal gộp/gỡ
  useEffect(() => {
    if (!rejectTarget || !isAdded(rejectTarget) || !replaceKeyword.trim()) {
      setReplaceOptions([]);
      return undefined;
    }
    const timer = setTimeout(() => {
      adminService.getReferenceValues(rejectTarget.type, replaceKeyword.trim())
        .then((res) => setReplaceOptions((res?.data || [])
          .filter((v) => v.id !== rejectTarget.targetReferenceValueId)
          .slice(0, 8)))
        .catch(() => setReplaceOptions([]));
    }, 300);
    return () => clearTimeout(timer);
  }, [rejectTarget, replaceKeyword]);

  const showToast = useCallback(
    (type, message) => setToast({ show: true, type, message }),
    [],
  );

  const fetchSuggestions = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await adminService.getSuggestions(statusFilter, currentPage - 1, PAGE_SIZE);
      const data = res?.data || {};
      // Trang hiện tại trống (vừa duyệt hết) thì lùi về trang trước
      if ((data.content || []).length === 0 && currentPage > 1) {
        setCurrentPage(currentPage - 1);
        return;
      }
      setSuggestions(data.content || []);
      setTotalPages(data.totalPages || 0);
    } catch (error) {
      showToast("error", tx("Không tải được danh sách đề xuất."));
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, currentPage, showToast]);

  useEffect(() => {
    fetchSuggestions();
  }, [fetchSuggestions]);


  const handleApprove = async (suggestion) => {
    if (
      !(await confirmDialog({
        title: isAdded(suggestion) ? tx("Giữ kỹ năng") : tx("Duyệt đề xuất"),
        message: isAdded(suggestion)
          ? tx("Giữ kỹ năng \"{{v0}}\" trong danh mục?", { v0: suggestion.name })
          : tx("Duyệt đề xuất \"{{v0}}\" ({{v1}})?", { v0: suggestion.name, v1: REQUEST_TYPE_LABEL[suggestion.requestType] }),
        confirmText: isAdded(suggestion) ? tx("Giữ") : tx("Duyệt"),
      }))
    )
      return;
    setProcessingId(suggestion.id);
    try {
      await adminService.approveSuggestion(suggestion.id);
      showToast("success", tx("Đã duyệt đề xuất."));
      fetchSuggestions();
    } catch (error) {
      // Quan trọng: DELETE có thể bị chặn nếu skill/language đang được candidate khác dùng
      // (xem AdminServiceImpl.applyDelete) — message trả về từ BE đã đủ rõ ràng, hiển thị thẳng.
      showToast(
        "error",
        error.response?.data?.message || tx("Duyệt đề xuất thất bại."),
      );
    } finally {
      setProcessingId(null);
    }
  };

  const openRejectModal = (suggestion) => {
    setRejectTarget(suggestion);
    setReviewNote("");
    setReplaceKeyword("");
    setReplaceOptions([]);
    setReplaceWith(null);
  };

  const handleReject = async () => {
    if (!rejectTarget) return;
    setProcessingId(rejectTarget.id);
    try {
      const added = isAdded(rejectTarget);
      await adminService.rejectSuggestion(rejectTarget.id, reviewNote, added ? replaceWith?.id ?? null : null);
      showToast("success", !added
        ? tx("Đã từ chối đề xuất.")
        : replaceWith
          ? tx("Đã gộp \"{{v0}}\" vào \"{{v1}}\".", { v0: rejectTarget.name, v1: replaceWith.name })
          : tx("Đã gỡ \"{{v0}}\" khỏi danh mục và các hồ sơ.", { v0: rejectTarget.name }));
      setRejectTarget(null);
      fetchSuggestions();
    } catch (error) {
      showToast(
        "error",
        error.response?.data?.message || tx("Từ chối đề xuất thất bại."),
      );
    } finally {
      setProcessingId(null);
    }
  };

  const columns = [
    {
      header: tx("Loại"),
      accessor: "requestType",
      render: (row) => (
        <Badge variant={REQUEST_TYPE_BADGE[row.requestType]}>
          {isAdded(row) ? tx("Ứng viên đã thêm") : REQUEST_TYPE_LABEL[row.requestType]}
        </Badge>
      ),
    },
    {
      header: tx("Danh mục"),
      accessor: "type",
      render: (row) => TYPE_LABEL[row.type] || row.type,
    },
    {
      header: tx("Nội dung đề xuất"),
      render: (row) => (
        <div>
          <p className="font-medium text-slate-800">{row.name}</p>
          {isAdded(row) && (
            <p className="text-xs text-slate-400">{tx("Đang dùng trong hồ sơ, chờ kiểm tra tên")}</p>
          )}
          {row.requestType !== "CREATE" && (
            <p className="text-xs text-slate-400">
              {tx("Giá trị trong danh mục: #{{id}}", { id: row.targetReferenceValueId })}
            </p>
          )}
        </div>
      ),
    },
    {
      header: tx("Người đề xuất"),
      render: (row) => (
        <div>
          <p className="font-medium text-slate-800">
            {row.requesterName || tx("Ứng viên #{{id}}", { id: row.requestedByUserId })}
          </p>
          {row.requesterEmail && (
            <p className="text-xs text-slate-400">{row.requesterEmail}</p>
          )}
        </div>
      ),
    },
    { header: tx("Ngày gửi"), render: (row) => formatDateTime(row.createdAt) },
    {
      header: tx("Trạng thái"),
      render: (row) => (
        <div>
          <Badge variant={STATUS_BADGE[row.status]}>
            {STATUS_LABEL[row.status]}
          </Badge>
          {row.status !== "PENDING" && row.reviewNote && (
            <p
              className="text-xs text-slate-400 mt-1 max-w-[180px] truncate"
              title={row.reviewNote}
            >
              {row.reviewNote}
            </p>
          )}
        </div>
      ),
    },
    {
      header: tx("Hành động"),
      className: "text-right",
      render: (row) => {
        if (row.status !== "PENDING") return null;
        const isProcessing = processingId === row.id;
        return (
          <div className="flex items-center justify-end gap-2">
            <button
              onClick={() => handleApprove(row)}
              disabled={isProcessing}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg disabled:opacity-50"
            >
              <Check size={14} /> {isAdded(row) ? tx("Giữ") : tx("Duyệt")}
            </button>
            <button
              onClick={() => openRejectModal(row)}
              disabled={isProcessing}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg disabled:opacity-50"
            >
              <X size={14} /> {isAdded(row) ? tx("Gộp / Gỡ") : tx("Từ chối")}
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
          {tx("Kiểm duyệt Kỹ năng / Ngôn ngữ")}
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          {tx("Kỹ năng mới do ứng viên thêm được dùng ngay; admin giữ lại, gộp vào kỹ năng có sẵn hoặc gỡ bỏ. Ngôn ngữ mới chỉ được thêm khi admin duyệt.")}
        </p>
      </div>

      {toast.show && (
        <Toast
          type={toast.type}
          message={toast.message}
          onClose={() => setToast({ show: false })}
        />
      )}

      <div className="card p-2 inline-flex gap-1">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.value}
            onClick={() => { setStatusFilter(tab.value); setCurrentPage(1); }}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${ statusFilter === tab.value ? "bg-brand-600 text-white" : "text-slate-500 hover:bg-slate-50" }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="card p-4">
        <Table
          columns={columns}
          data={suggestions}
          isLoading={isLoading}
          emptyMessage={tx("Không có đề xuất nào ở trạng thái này.")}
        />
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
        />
      </div>

      {/* Modal nhập lý do từ chối */}
      <Modal
        isOpen={!!rejectTarget}
        onClose={() => setRejectTarget(null)}
        title={rejectTarget && isAdded(rejectTarget) ? tx("Gộp hoặc gỡ kỹ năng") : tx("Từ chối đề xuất")}
      >
        <div className="p-5 min-w-[380px] max-w-[480px]">
          {rejectTarget && isAdded(rejectTarget) ? (
            <div className="mb-3 space-y-2">
              <p className="text-sm text-slate-600">
                {tx("Kỹ năng \"{{v0}}\" sẽ bị xoá khỏi danh mục. Chọn kỹ năng có sẵn để chuyển các hồ sơ đang dùng sang; bỏ trống thì kỹ năng bị gỡ khỏi các hồ sơ đó.", { v0: rejectTarget.name })}
              </p>
              {replaceWith ? (
                <div className="flex items-center justify-between gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm">
                  <span>{tx("Gộp vào: {{v0}}", { v0: replaceWith.name })}</span>
                  <button type="button" onClick={() => setReplaceWith(null)} className="text-xs font-semibold text-slate-500 hover:text-rose-600">
                    {tx("Bỏ chọn")}
                  </button>
                </div>
              ) : (
                <div className="relative">
                  <input
                    value={replaceKeyword}
                    onChange={(e) => setReplaceKeyword(e.target.value)}
                    placeholder={tx("Tìm kỹ năng thay thế (không bắt buộc)...")}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-brand-500"
                  />
                  {replaceOptions.length > 0 && (
                    <ul className="mt-1 max-h-40 overflow-y-auto rounded-lg border border-slate-200 bg-surface">
                      {replaceOptions.map((opt) => (
                        <li key={opt.id}>
                          <button
                            type="button"
                            onClick={() => { setReplaceWith({ id: opt.id, name: opt.name }); setReplaceKeyword(""); }}
                            className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50"
                          >
                            {opt.name}
                            <span className="ml-2 text-xs text-slate-400">{tx("{{n}} hồ sơ", { n: opt.usageCount ?? 0 })}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
              <p className="text-xs text-slate-400">{tx("Ghi chú (ứng viên đã thêm sẽ thấy):")}</p>
            </div>
          ) : (
            <p className="text-sm text-slate-600 mb-3">
              {tx("Từ chối đề xuất")}{" "}
              <span className="font-semibold">"{rejectTarget?.name}"</span>{tx(". Lý do sẽ hiển thị cho candidate.")}
            </p>
          )}
          <textarea
            rows={3}
            value={reviewNote}
            onChange={(e) => setReviewNote(e.target.value)}
            placeholder={tx("VD: Trùng với kỹ năng đã có, viết sai chính tả...")}
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-100 resize-none"
          />
          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={() => setRejectTarget(null)}>
              {tx("Hủy")}
            </Button>
            <Button
              onClick={handleReject}
              isLoading={processingId === rejectTarget?.id}
            >
              {rejectTarget && isAdded(rejectTarget)
                ? (replaceWith ? tx("Gộp kỹ năng") : tx("Gỡ kỹ năng"))
                : tx("Xác nhận từ chối")}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default SuggestionModerationPage;
