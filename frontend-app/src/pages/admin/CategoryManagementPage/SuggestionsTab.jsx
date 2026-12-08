// Tab "Đề xuất" của trang Quản lý danh mục: duyệt đề xuất thêm Kỹ năng/Ngôn ngữ của ứng viên.
import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Check, X } from "lucide-react";
import Table from "../../../components/common/Table";
import Badge from "../../../components/common/Badge";
import Pagination from "../../../components/common/Pagination";
import Modal from "../../../components/common/Modal";
import Button from "../../../components/common/Button";
import Toast from "../../../components/common/Toast";
import adminService from "../../../features/admin/adminService";
import { tx, locale } from "@/i18n";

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

const formatDateTime = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleString(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

/** @param {Function} [onChanged] - gọi sau khi duyệt/từ chối (cập nhật số chờ duyệt, danh mục) */
const SuggestionsTab = ({ onChanged }) => {
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [suggestions, setSuggestions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [toast, setToast] = useState({
    show: false,
    message: "",
    type: "info",
  });
  const [processingId, setProcessingId] = useState(null); // suggestionId đang gọi API duyệt/từ chối
  const [rejectTarget, setRejectTarget] = useState(null); // suggestion đang mở modal từ chối
  const [reviewNote, setReviewNote] = useState("");

  const showToast = useCallback(
    (type, message) => setToast({ show: true, type, message }),
    [],
  );

  const fetchSuggestions = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await adminService.getSuggestions(statusFilter);
      setSuggestions(res?.data || []);
      setCurrentPage(1);
    } catch (error) {
      showToast("error", tx("Không tải được danh sách đề xuất."));
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, showToast]);

  useEffect(() => {
    fetchSuggestions();
  }, [fetchSuggestions]);

  const pagedData = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return suggestions.slice(start, start + PAGE_SIZE);
  }, [suggestions, currentPage]);

  const totalPages = Math.max(1, Math.ceil(suggestions.length / PAGE_SIZE));

  const handleApprove = async (suggestion) => {
    const question = suggestion.requestType === "CREATE"
      ? tx("Duyệt \"{{v0}}\"? Giá trị sẽ được thêm vào danh mục và tự thêm vào hồ sơ của {{n}} người đề xuất.", {
          v0: suggestion.name,
          n: suggestion.requesterCount || 1,
        })
      : tx("Duyệt đề xuất \"{{v0}}\" ({{v1}})?", { v0: suggestion.name, v1: REQUEST_TYPE_LABEL[suggestion.requestType] });
    if (!window.confirm(question)) return;
    setProcessingId(suggestion.id);
    try {
      await adminService.approveSuggestion(suggestion.id);
      showToast("success", tx("Đã duyệt đề xuất."));
      fetchSuggestions();
      onChanged?.();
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
  };

  const handleReject = async () => {
    if (!rejectTarget || !reviewNote.trim()) return;
    setProcessingId(rejectTarget.id);
    try {
      await adminService.rejectSuggestion(rejectTarget.id, reviewNote);
      showToast("success", tx("Đã từ chối đề xuất."));
      setRejectTarget(null);
      fetchSuggestions();
      onChanged?.();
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
          {REQUEST_TYPE_LABEL[row.requestType]}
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
          {row.requesterCount > 1 && (
            <p className="text-xs font-semibold text-brand-600 mt-0.5">
              {tx("+{{n}} người khác cùng đề xuất", { n: row.requesterCount - 1 })}
            </p>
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
              <Check size={14} /> {tx("Duyệt")}
            </button>
            <button
              onClick={() => openRejectModal(row)}
              disabled={isProcessing}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg disabled:opacity-50"
            >
              <X size={14} /> {tx("Từ chối")}
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500">
        {tx("Ứng viên đề xuất thêm kỹ năng/ngôn ngữ chưa có trong danh mục dùng chung; đề xuất trùng tên được gộp làm một. Duyệt xong, giá trị được thêm vào danh mục và tự thêm vào hồ sơ của những người đề xuất; kết quả được gửi email cho họ.")}
      </p>

      {toast.show && (
        <Toast
          type={toast.type}
          message={toast.message}
          onClose={() => setToast({ show: false })}
        />
      )}

      <div className="inline-flex gap-1 rounded-xl bg-slate-100 p-1">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.value}
            onClick={() => setStatusFilter(tab.value)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${ statusFilter === tab.value ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700" }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="card p-4">
        <Table
          columns={columns}
          data={pagedData}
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
        title={tx("Từ chối đề xuất")}
      >
        <div className="p-5 min-w-[380px] max-w-[480px]">
          <p className="text-sm text-slate-600 mb-3">
            {tx("Từ chối đề xuất")}{" "}
            <span className="font-semibold">"{rejectTarget?.name}"</span>{tx(". Lý do sẽ được gửi cho người đề xuất.")}
          </p>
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
              disabled={!reviewNote.trim()}
            >
              {tx("Xác nhận từ chối")}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default SuggestionsTab;
