import React, { useState, useEffect, useRef } from "react";
import adminService from "../../../features/admin/adminService";
import Button from "../../../components/common/Button";
import Toast from "../../../components/common/Toast";
import Table from "../../../components/common/Table";
import Pagination from "../../../components/common/Pagination";
import Modal from "../../../components/common/Modal";
import { tx } from "@/i18n";
import { WORK_TYPE_LABEL } from "@/components/shared/jobLabels";
import { formatDate } from '@/utils/formatDate';

const STATUS_TABS = [
  { value: "PENDING", label: tx("Chờ duyệt") },
  { value: "ACTIVE", label: tx("Đang hiển thị") },
  { value: "REJECTED", label: tx("Đã từ chối") },
  { value: "CLOSED", label: tx("Đã đóng") },
];

const PAGE_SIZE = 10;

const EMPTY_TEXT = {
  PENDING: tx("Không có tin tuyển dụng nào chờ duyệt."),
  ACTIVE: tx("Không có tin nào đang hiển thị."),
  REJECTED: tx("Chưa có tin nào bị từ chối."),
  CLOSED: tx("Chưa có tin nào đã đóng."),
};


export default function JobModerationPage() {
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [jobs, setJobs] = useState([]);
  const [page, setPage] = useState(1); // bắt đầu từ 1 như Pagination
  const [totalPages, setTotalPages] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState({ type: null, message: "" });

  // State cho Modal Chi tiết
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [selectedJob, setSelectedJob] = useState(null);

  // State cho Modal Từ chối
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");

  useEffect(() => {
    fetchJobs(statusFilter, page);
  }, [statusFilter, page]);

  // Đổi tab nhanh: chỉ nhận kết quả của lần tải mới nhất
  const requestRef = useRef(0);
  const fetchJobs = async (status, pageNumber) => {
    const request = ++requestRef.current;
    setIsLoading(true);
    try {
      const res = await adminService.getJobs(status, pageNumber - 1, PAGE_SIZE);
      if (request !== requestRef.current) return;
      const data = res.data || {};
      // Trang hiện tại trống (vừa duyệt hết) thì lùi về trang trước
      if ((data.content || []).length === 0 && pageNumber > 1) {
        setPage(pageNumber - 1);
        return;
      }
      setJobs(data.content || []);
      setTotalPages(data.totalPages || 0);
    } catch (err) {
      if (request !== requestRef.current) return;
      setStatusMsg({
        type: "error",
        message: tx("Lỗi tải danh sách tin tuyển dụng."),
      });
    } finally {
      if (request === requestRef.current) setIsLoading(false);
    }
  };

  // Nội dung hoặc trạng thái đã đổi từ lúc tải trang (409): đóng chi tiết và tải lại danh sách
  const reloadIfChanged = (err) => {
    if (err.response?.status !== 409) return;
    setIsRejectModalOpen(false);
    setIsDetailModalOpen(false);
    fetchJobs(statusFilter, page);
  };

  const handleViewDetails = (job) => {
    setSelectedJob(job);
    setIsDetailModalOpen(true);
  };

  const handleApprove = async (jobId) => {
    try {
      await adminService.moderateJob(jobId, "APPROVED", "", selectedJob?.contentVersion);
      setStatusMsg({
        type: "success",
        message: tx("Đã phê duyệt tin tuyển dụng."),
      });
      fetchJobs(statusFilter, page);
      setIsDetailModalOpen(false);
    } catch (err) {
      setStatusMsg({
        type: "error",
        message: err.response?.data?.message || tx("Thao tác thất bại."),
      });
      reloadIfChanged(err);
    }
  };

  const handleOpenRejectModal = () => {
    setRejectReason("");
    setIsRejectModalOpen(true);
  };

  const handleConfirmReject = async () => {
    if (!rejectReason.trim()) {
      setStatusMsg({ type: "error", message: tx("Vui lòng nhập lý do từ chối.") });
      return;
    }

    try {
      await adminService.moderateJob(selectedJob.id, "REJECTED", rejectReason, selectedJob.contentVersion);
      setStatusMsg({ type: "success", message: tx("Đã từ chối tin tuyển dụng.") });
      fetchJobs(statusFilter, page);
      setIsRejectModalOpen(false);
      setIsDetailModalOpen(false);
    } catch (err) {
      setStatusMsg({
        type: "error",
        message: err.response?.data?.message || tx("Thao tác thất bại."),
      });
      reloadIfChanged(err);
    }
  };

  const columns = [
    {
      header: tx("Tiêu đề công việc"),
      accessor: "title",
      render: (row) => (
        <div>
          <span className="font-medium text-slate-800">{row.title}</span>
          {row.rejectionReason && (
            <p
              className="text-xs text-rose-600 max-w-[320px] truncate"
              title={row.rejectionReason}
            >
              {row.status === "PENDING"
                ? tx("Gửi lại sau khi bị từ chối: {{reason}}", { reason: row.rejectionReason })
                : tx("Lý do: {{reason}}", { reason: row.rejectionReason })}
            </p>
          )}
        </div>
      ),
    },
    { header: tx("Công ty"), accessor: "companyName" },
    {
      header: tx("Mức lương"),
      accessor: "salaryRange",
      render: (row) => (
        <span className="text-green-600 font-semibold">
          {row.salaryRange || tx("Thỏa thuận")}
        </span>
      ),
    },
    {
      header: tx("Ngày đăng"),
      accessor: "createdAt",
      render: (row) => (
        <span>{formatDate(row.createdAt, "—")}</span>
      ),
    },
    {
      header: tx("Hành động"),
      className: "text-center",
      render: (row) => (
        <div className="flex gap-2 justify-center">
          <Button
            variant="outline"
            onClick={() => handleViewDetails(row)}
            className="px-3 py-1 border-brand-600 text-brand-600 hover:bg-brand-50"
          >
            {tx("Xem chi tiết")}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="card p-6">
      <h2 className="text-xl font-bold text-slate-800 mb-6">
        {tx("Kiểm duyệt Tin tuyển dụng")}
      </h2>

      {statusMsg.type && (
        <div className="mb-4">
          <Toast type={statusMsg.type} message={statusMsg.message} />
        </div>
      )}

      <div className="inline-flex gap-1 p-1 mb-4 rounded-xl bg-slate-50 border border-slate-100">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.value}
            onClick={() => { setStatusFilter(tab.value); setPage(1); }}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${statusFilter === tab.value ? "bg-brand-600 text-white" : "text-slate-500 hover:bg-surface"}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <Table
        columns={columns}
        data={jobs}
        isLoading={isLoading}
        emptyMessage={EMPTY_TEXT[statusFilter]}
      />
      <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />

      {/* --- MODAL XEM CHI TIẾT TIN TUYỂN DỤNG --- */}
      <Modal
        isOpen={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        title={tx("Chi tiết bản mô tả công việc (JD)")}
      >
        {selectedJob && (
          <div className="flex flex-col gap-4 text-sm text-slate-700 max-h-[70vh] overflow-y-auto pr-2">
            <div className="border-b pb-3">
              <h3 className="text-xl font-bold text-brand-700">
                {selectedJob.title}
              </h3>
              <p className="text-slate-500 mt-1">{selectedJob.companyName}</p>
            </div>

            {selectedJob.rejectionReason && (
              <div className="bg-rose-50 border border-rose-100 text-rose-700 p-3 rounded-lg">
                <p className="font-semibold mb-1">
                  {selectedJob.status === "PENDING"
                    ? tx("Lý do từ chối lần trước (nhà tuyển dụng đã sửa và gửi lại)")
                    : tx("Lý do từ chối")}
                </p>
                <p className="whitespace-pre-wrap">{selectedJob.rejectionReason}</p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4 bg-slate-50 p-3 rounded border">
              <div>
                <span className="font-semibold text-slate-900">{tx("Mức lương:")}</span>{" "}
                {selectedJob.salaryRange || tx("Thỏa thuận")}
              </div>
              <div>
                <span className="font-semibold text-slate-900">{tx("Hình thức:")}</span>{" "}
                {WORK_TYPE_LABEL[selectedJob.workType] || selectedJob.workType || "—"}
              </div>
              <div>
                <span className="font-semibold text-slate-900">{tx("Địa điểm:")}</span>{" "}
                {selectedJob.location}
              </div>
              <div>
                <span className="font-semibold text-slate-900">{tx("Hạn nộp:")}</span>{" "}
                {formatDate(selectedJob.expiresAt, "—")}
              </div>
            </div>

            <div>
              <span className="font-semibold text-slate-900 block mb-1">
                {tx("Mô tả công việc:")}
              </span>
              <p className="whitespace-pre-wrap bg-surface border p-3 rounded">
                {selectedJob.description || tx("Không có mô tả.")}
              </p>
            </div>

            <div>
              <span className="font-semibold text-slate-900 block mb-1">
                {tx("Yêu cầu chuyên môn:")}
              </span>
              <p className="whitespace-pre-wrap bg-surface border p-3 rounded">
                {selectedJob.requirements || tx("Không có yêu cầu.")}
              </p>
            </div>

            {selectedJob.status === "PENDING" && (
              <div className="flex justify-end gap-3 mt-4 border-t pt-4 sticky bottom-0 bg-surface">
                <Button
                  variant="outline"
                  onClick={handleOpenRejectModal}
                  className="text-red-600 border-red-600 hover:bg-red-50"
                >
                  {tx("Từ chối tin")}
                </Button>
                <Button
                  variant="primary"
                  onClick={() => handleApprove(selectedJob.id)}
                >
                  {tx("Duyệt và hiển thị")}
                </Button>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* --- MODAL NHẬP LÝ DO TỪ CHỐI --- */}
      <Modal
        isOpen={isRejectModalOpen}
        onClose={() => setIsRejectModalOpen(false)}
        title={tx("Lý do từ chối tin")}
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-slate-600">
            {tx("Lý do sẽ hiện ở trang quản lý tin của nhà tuyển dụng và được gửi qua email. Nhà tuyển dụng có thể sửa tin rồi gửi duyệt lại.")}
          </p>
          <textarea
            className="w-full border rounded p-2 text-sm focus:outline-none focus:ring focus:border-brand-300"
            rows="4"
            placeholder={tx("Nhập lý do vi phạm (Ví dụ: Tin có dấu hiệu lừa đảo, nội dung không phù hợp...)")}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
          ></textarea>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setIsRejectModalOpen(false)}
            >
              {tx("Hủy")}
            </Button>
            <Button
              variant="primary"
              onClick={handleConfirmReject}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {tx("Xác nhận từ chối")}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
