import React, { useState, useEffect, useRef } from "react";
import {
  ShieldCheck,
  Eye,
  Building2,
  Globe,
  FileText,
  CheckCircle,
  XCircle,
  AlertTriangle,
} from "lucide-react";
import adminService from "../../../features/admin/adminService";
import Button from "../../../components/common/Button";
import Toast from "../../../components/common/Toast";
import Table from "../../../components/common/Table";
import Pagination from "../../../components/common/Pagination";
import Modal from "../../../components/common/Modal";
import { tx } from "@/i18n";
import { getFileUrl } from "@/utils/fileUrl";
import { companySizeLabel } from "@/components/company/companyMeta";
import { safeUrl } from '@/utils/safeUrl';

const STATUS_TABS = [
  { value: "PENDING", label: tx("Chờ duyệt") },
  { value: "APPROVED", label: tx("Đã duyệt") },
  { value: "REJECTED", label: tx("Đã từ chối") },
];

const PAGE_SIZE = 10;

const EMPTY_TEXT = {
  PENDING: tx("Không có hồ sơ chờ duyệt"),
  APPROVED: tx("Chưa có doanh nghiệp nào được duyệt"),
  REJECTED: tx("Chưa có hồ sơ nào bị từ chối"),
};

export default function CompanyModerationPage() {
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [companies, setCompanies] = useState([]);
  const [page, setPage] = useState(1); // bắt đầu từ 1 như Pagination
  const [totalPages, setTotalPages] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState({ type: null, message: "" });

  // State cho Modal Xem chi tiết
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState(null);

  // State cho Modal Từ chối
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");

  useEffect(() => {
    fetchCompanies(statusFilter, page);
  }, [statusFilter, page]);

  // Đổi tab nhanh: chỉ nhận kết quả của lần tải mới nhất
  const requestRef = useRef(0);
  const fetchCompanies = async (status, pageNumber) => {
    const request = ++requestRef.current;
    setIsLoading(true);
    try {
      const res = await adminService.getCompanies(status, pageNumber - 1, PAGE_SIZE);
      if (request !== requestRef.current) return;
      const data = res.data || {};
      // Trang hiện tại trống (vừa duyệt hết) thì lùi về trang trước
      if ((data.content || []).length === 0 && pageNumber > 1) {
        setPage(pageNumber - 1);
        return;
      }
      setCompanies(data.content || []);
      setTotalPages(data.totalPages || 0);
    } catch (error) {
      if (request !== requestRef.current) return;
      setStatusMsg({
        type: "error",
        message: tx("Lỗi tải danh sách doanh nghiệp."),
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
    fetchCompanies(statusFilter, page);
  };

  const handleViewDetails = (company) => {
    setSelectedCompany(company);
    setIsDetailModalOpen(true);
  };

  const handleApprove = async (companyId) => {
    try {
      await adminService.moderateCompany(companyId, "APPROVED", "", selectedCompany?.contentVersion);
      setStatusMsg({
        type: "success",
        message: tx("Đã duyệt hồ sơ doanh nghiệp thành công."),
      });
      fetchCompanies(statusFilter, page);
      setIsDetailModalOpen(false);
    } catch (err) {
      setStatusMsg({
        type: "error",
        message: err.response?.data?.message || tx("Thao tác thất bại. Vui lòng thử lại."),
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
      setStatusMsg({
        type: "error",
        message: tx("Vui lòng nhập lý do từ chối để thông báo cho doanh nghiệp."),
      });
      return;
    }

    try {
      await adminService.moderateCompany(
        selectedCompany.id,
        "REJECTED",
        rejectReason,
        selectedCompany.contentVersion,
      );
      setStatusMsg({
        type: "success",
        message: tx("Đã từ chối hồ sơ doanh nghiệp."),
      });
      fetchCompanies(statusFilter, page);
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
      header: tx("Doanh nghiệp"),
      accessor: "companyName",
      render: (row) => (
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded bg-slate-50 border border-slate-100 flex items-center justify-center overflow-hidden flex-shrink-0">
            {row.logoUrl ? (
              <img
                src={getFileUrl(row.logoUrl)}
                alt="Logo"
                className="w-full h-full object-contain"
              />
            ) : (
              <Building2 className="w-5 h-5 text-slate-400" />
            )}
          </div>
          <div className="min-w-0">
            <span className="font-semibold text-slate-900">{row.companyName}</span>
            {row.rejectionReason && (
              <p
                className="text-xs text-rose-600 max-w-[320px] truncate"
                title={row.rejectionReason}
              >
                {row.verificationStatus === "PENDING"
                  ? tx("Gửi lại sau khi bị từ chối: {{reason}}", { reason: row.rejectionReason })
                  : tx("Lý do: {{reason}}", { reason: row.rejectionReason })}
              </p>
            )}
          </div>
        </div>
      ),
    },
    {
      header: "Website",
      accessor: "website",
      render: (row) =>
        safeUrl(row.website) ? (
          <a
            href={safeUrl(row.website)}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 text-brand-600 hover:text-brand-800 transition-colors font-medium"
          >
            <Globe className="w-4 h-4" />
            {row.website.replace(/^https?:\/\//, "")}
          </a>
        ) : row.website ? (
          // Link không hợp lệ (vd javascript:...): hiện dạng chữ để admin thấy mà kiểm duyệt
          <span className="break-all text-rose-600" title={tx("Link không hợp lệ")}>{row.website}</span>
        ) : (
          <span className="text-slate-400 italic">{tx("Chưa cập nhật")}</span>
        ),
    },
    {
      header: tx("Hành động"),
      className: "text-center w-32",
      render: (row) => (
        <div className="flex justify-center">
          <Button
            variant="outline"
            onClick={() => handleViewDetails(row)}
            className="flex items-center gap-2 px-3 py-1.5 text-sm border-slate-300 text-slate-700 hover:bg-slate-50 hover:text-brand-600 hover:border-brand-300 transition-all"
          >
            <Eye className="w-4 h-4" />
            {tx("Chi tiết")}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="max-w-6xl mx-auto pb-10">
      {/* Header Section */}
      <div className="mb-8">
        <h1 className="font-display text-2xl font-bold text-slate-900 flex items-center gap-2 mb-2">
          <ShieldCheck className="w-7 h-7 text-brand-600" />
          {tx("Kiểm Duyệt Doanh Nghiệp")}
        </h1>
        <p className="text-slate-500 text-sm">
          {tx("Quản lý và phê duyệt hồ sơ đăng ký từ các nhà tuyển dụng mới trên hệ thống.")}
        </p>
      </div>

      {statusMsg.type && (
        <div className="mb-6">
          <Toast type={statusMsg.type} message={statusMsg.message} />
        </div>
      )}

      <div className="card p-2 inline-flex gap-1 mb-4">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.value}
            onClick={() => { setStatusFilter(tab.value); setPage(1); }}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${statusFilter === tab.value ? "bg-brand-600 text-white" : "text-slate-500 hover:bg-slate-50"}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Main Table Section */}
      <div className="card overflow-hidden">
        <Table
          columns={columns}
          data={companies}
          isLoading={isLoading}
          emptyMessage={
            <div className="py-12 flex flex-col items-center justify-center text-slate-500">
              <ShieldCheck className="w-12 h-12 text-slate-300 mb-3" />
              <p className="text-lg font-medium text-slate-600">
                {EMPTY_TEXT[statusFilter]}
              </p>
            </div>
          }
        />
        <Pagination className="mb-4" currentPage={page} totalPages={totalPages} onPageChange={setPage} />
      </div>

      {/* --- MODAL 1: XEM CHI TIẾT --- */}
      <Modal
        isOpen={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        title={tx("Chi tiết hồ sơ đăng ký")}
      >
        {selectedCompany && (
          <div className="flex flex-col gap-6">
            {/* Header Modal - Thông tin cơ bản */}
            <div className="flex items-start gap-5">
              <div className="w-20 h-20 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-center overflow-hidden flex-shrink-0 shadow-sm">
                {selectedCompany.logoUrl ? (
                  <img
                    src={getFileUrl(selectedCompany.logoUrl)}
                    alt="Logo"
                    className="w-full h-full object-contain p-1"
                  />
                ) : (
                  <Building2 className="w-8 h-8 text-slate-300" />
                )}
              </div>
              <div className="flex-1 pt-1">
                <h3 className="text-xl font-bold text-slate-900 mb-2">
                  {selectedCompany.companyName}
                </h3>
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <Globe className="w-4 h-4" />
                  {safeUrl(selectedCompany.website) ? (
                    <a
                      href={safeUrl(selectedCompany.website)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-brand-600 hover:underline font-medium"
                    >
                      {selectedCompany.website}
                    </a>
                  ) : selectedCompany.website ? (
                    <span className="break-all text-rose-600" title={tx("Link không hợp lệ")}>
                      {selectedCompany.website}
                    </span>
                  ) : (
                    <span className="italic text-slate-400">
                      {tx("Không có website")}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Thông tin chung do doanh nghiệp khai (không bắt buộc) */}
            <dl className="grid grid-cols-1 gap-3 rounded-lg border border-slate-100 bg-slate-50 p-4 text-sm sm:grid-cols-2">
              {[
                [tx("Lĩnh vực"), selectedCompany.industry],
                [tx("Quy mô"), companySizeLabel(selectedCompany.companySize)],
                [tx("Năm thành lập"), selectedCompany.foundedYear],
                [tx("Trụ sở"), selectedCompany.address],
              ].map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="text-xs text-slate-500">{label}</dt>
                  <dd className={value ? "font-medium text-slate-800" : "italic text-slate-400"}>{value || tx("Chưa khai")}</dd>
                </div>
              ))}
            </dl>

            {/* Phân thân Modal - Giới thiệu */}
            <div>
              <h4 className="flex items-center gap-2 text-sm font-semibold text-slate-800 mb-3 uppercase tracking-wider">
                <FileText className="w-4 h-4 text-slate-500" />
                {tx("Giới thiệu công ty")}
              </h4>
              <div className="bg-slate-50 p-4 rounded-lg border border-slate-100 text-sm text-slate-700 leading-relaxed whitespace-pre-wrap max-h-60 overflow-y-auto">
                {selectedCompany.description || (
                  <span className="italic text-slate-400">
                    {tx("Doanh nghiệp chưa cập nhật phần giới thiệu chi tiết.")}
                  </span>
                )}
              </div>
            </div>

            {selectedCompany.rejectionReason && (
              <div className="bg-rose-50 border border-rose-100 text-rose-700 p-3 rounded-lg text-sm">
                <p className="font-semibold mb-1">
                  {selectedCompany.verificationStatus === "PENDING"
                    ? tx("Lý do từ chối lần trước (doanh nghiệp đã sửa và gửi lại)")
                    : tx("Lý do từ chối")}
                </p>
                <p className="whitespace-pre-wrap">{selectedCompany.rejectionReason}</p>
              </div>
            )}

            {/* Footer Modal - Hành động (chỉ hồ sơ đang chờ duyệt) */}
            {selectedCompany.verificationStatus === "PENDING" && (
            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 mt-2">
              <Button
                variant="outline"
                onClick={handleOpenRejectModal}
                className="flex items-center gap-2 text-red-600 border-red-200 hover:bg-red-50 hover:border-red-300"
              >
                <XCircle className="w-4 h-4" />
                {tx("Từ chối hồ sơ")}
              </Button>
              <Button
                onClick={() => handleApprove(selectedCompany.id)}
                className="flex items-center gap-2 bg-brand-600 hover:bg-brand-700 text-white"
              >
                <CheckCircle className="w-4 h-4" />
                {tx("Duyệt hồ sơ")}
              </Button>
            </div>
            )}
          </div>
        )}
      </Modal>

      {/* --- MODAL 2: NHẬP LÝ DO TỪ CHỐI --- */}
      <Modal
        isOpen={isRejectModalOpen}
        onClose={() => setIsRejectModalOpen(false)}
        title={tx("Từ chối hồ sơ")}
      >
        <div className="flex flex-col gap-5">
          <div className="bg-red-50 text-red-700 p-3 rounded-lg flex gap-3 text-sm border border-red-100">
            <AlertTriangle className="w-5 h-5 flex-shrink-0" />
            <p>
              {tx("Hành động này sẽ gửi thông báo yêu cầu doanh nghiệp")}{" "}
              <strong>{selectedCompany?.companyName}</strong> {tx("cập nhật lại thông tin. Vui lòng ghi rõ lý do.")}
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              {tx("Lý do từ chối (Bắt buộc)")}
            </label>
            <textarea
              className="w-full border border-slate-300 rounded-lg p-3 text-sm focus:outline-none focus:ring-2 focus:ring-red-100 focus:border-red-500 transition-colors"
              rows="4"
              placeholder={tx("Ví dụ: Tên công ty không hợp lệ, hình ảnh logo vi phạm bản quyền...")}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              autoFocus
            ></textarea>
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <Button
              variant="outline"
              onClick={() => setIsRejectModalOpen(false)}
            >
              {tx("Hủy bỏ")}
            </Button>
            <Button
              onClick={handleConfirmReject}
              className="bg-red-600 hover:bg-red-700 text-white flex items-center gap-2"
            >
              {tx("Xác nhận từ chối")}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
