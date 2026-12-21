import PlanQuotaHint from '@/components/shared/PlanQuotaHint';
import { notifyPlanChanged } from '@/features/subscription/planMeta';
import React, { useState, useEffect, useRef } from "react";
import UploadedCvList from "./UploadedCvList";
import { useNavigate } from "react-router-dom";
import Button from "../../../components/common/Button";
import Modal from "../../../components/common/Modal";
import Toast from "../../../components/common/Toast";
import candidateService from "../../../features/candidate/candidateService";
import authService from "../../../features/auth/authService";
import { TEMPLATE_LIST } from "../../../components/cv-builder/templates/registry";
import { importCvFile, isAcceptedCvFile, CV_FILE_ACCEPT } from "@/features/candidate/importCvFile";
import { tx, locale } from "@/i18n";
import cvFileService, { useCvThumbnail } from "@/features/files/cvFileService";

const styles = `
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');

  .wl-manager * { box-sizing: border-box; font-family: 'Inter', sans-serif; }

  .wl-manager {
    min-height: 100vh;
    background: var(--color-brand-50);
  }

  /* Hero */
  .wl-hero {
    background: linear-gradient(135deg, #2563EB 0%, #14B8A6 100%);
    padding: 48px 0 80px;
    position: relative;
    overflow: hidden;
  }
  .wl-hero::before {
    content: '';
    position: absolute;
    top: -60px; right: -60px;
    width: 320px; height: 320px;
    background: color-mix(in oklab, var(--color-surface) 06%, transparent);
    border-radius: 50%;
  }
  .wl-hero::after {
    content: '';
    position: absolute;
    bottom: -80px; left: 10%;
    width: 200px; height: 200px;
    background: color-mix(in oklab, var(--color-surface) 05%, transparent);
    border-radius: 50%;
  }
  .wl-hero-inner {
    max-width: 1100px;
    margin: 0 auto;
    padding: 0 32px;
    position: relative;
    z-index: 1;
  }
  .wl-hero-badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    background: color-mix(in oklab, var(--color-surface) 15%, transparent);
    border: 1px solid color-mix(in oklab, var(--color-surface) 25%, transparent);
    border-radius: 20px;
    padding: 4px 14px;
    font-size: 12px;
    font-weight: 600;
    color: #fff;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    margin-bottom: 16px;
  }
  .wl-hero h1 {
    font-size: 36px;
    font-weight: 800;
    color: #fff;
    margin: 0 0 10px;
    letter-spacing: -0.5px;
    line-height: 1.2;
  }
  .wl-hero p {
    color: color-mix(in oklab, var(--color-surface) 78%, transparent);
    font-size: 15px;
    margin: 0;
  }
  .wl-hero-actions {
    margin-top: 28px;
    display: flex;
    gap: 12px;
    align-items: center;
    flex-wrap: wrap;
  }
  .wl-btn-primary {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    background: var(--color-surface);
    color: #2563EB;
    font-weight: 700;
    font-size: 14px;
    padding: 11px 22px;
    border-radius: 10px;
    border: none;
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 4px 14px rgba(0,0,0,0.12);
    font-family: 'Inter', sans-serif;
  }
  .wl-btn-primary:hover {
    transform: translateY(-1px);
    box-shadow: 0 6px 20px rgba(0,0,0,0.16);
  }
  .wl-btn-ghost {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    background: color-mix(in oklab, var(--color-surface) 15%, transparent);
    color: #fff;
    font-weight: 600;
    font-size: 14px;
    padding: 11px 20px;
    border-radius: 10px;
    border: 1px solid color-mix(in oklab, var(--color-surface) 30%, transparent);
    cursor: pointer;
    transition: all 0.2s;
    font-family: 'Inter', sans-serif;
  }
  .wl-btn-ghost:hover { background: color-mix(in oklab, var(--color-surface) 22%, transparent); }

  /* Stats */
  .wl-stats-strip {
    background: var(--color-surface);
    border-bottom: 1px solid var(--color-slate-200);
  }
  .wl-stats-inner {
    max-width: 1100px;
    margin: 0 auto;
    padding: 0 32px;
    display: flex;
    gap: 0;
  }
  .wl-stat {
    padding: 20px 32px 20px 0;
    border-right: 1px solid var(--color-slate-100);
    margin-right: 32px;
  }
  .wl-stat:last-child { border-right: none; }
  .wl-stat-num {
    font-size: 26px;
    font-weight: 800;
    color: var(--color-slate-900);
    line-height: 1;
  }
  .wl-stat-num span { color: #2563EB; }
  .wl-stat-label {
    font-size: 12px;
    color: var(--color-slate-400);
    font-weight: 500;
    margin-top: 4px;
  }

  /* Body */
  .wl-body {
    max-width: 1100px;
    margin: 0 auto;
    padding: 40px 32px 60px;
  }
  .wl-section-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 24px;
  }
  .wl-section-title {
    font-size: 20px;
    font-weight: 700;
    color: var(--color-slate-900);
    margin: 0;
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .wl-section-title-dot {
    width: 6px; height: 6px;
    background: linear-gradient(135deg, #2563EB, #14B8A6);
    border-radius: 50%;
    flex-shrink: 0;
  }
  .wl-count-badge {
    background: var(--color-brand-50);
    color: #2563EB;
    font-size: 12px;
    font-weight: 700;
    padding: 2px 9px;
    border-radius: 20px;
  }

  /* Grid */
  .wl-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: 24px;
  }

  /* Card */
  .wl-card {
    background: var(--color-surface);
    border: 1px solid var(--color-slate-200);
    border-radius: 16px;
    overflow: hidden;
    transition: box-shadow 0.25s, border-color 0.25s, transform 0.25s;
  }
  .wl-card:hover {
    box-shadow: 0 12px 40px rgba(37,99,235,0.13);
    border-color: var(--color-brand-200);
    transform: translateY(-3px);
  }

  /* Thumbnail */
  .wl-card-thumb {
    height: 290px;
    background: linear-gradient(160deg, var(--color-brand-50) 0%, var(--color-indigo-100) 100%);
    position: relative;
    overflow: hidden;
    cursor: pointer;
  }
  .wl-card-thumb img {
    width: 100%; height: 100%;
    object-fit: cover;
    object-position: top;
    display: block;
    transition: transform 0.35s ease;
  }
  .wl-card:hover .wl-card-thumb img { transform: scale(1.03); }

  /* Glass overlay */
  .wl-glass-overlay {
    position: absolute;
    inset: 0;
    background: rgba(15,23,42,0);
    backdrop-filter: blur(0px);
    -webkit-backdrop-filter: blur(0px);
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background 0.3s, backdrop-filter 0.3s;
  }
  .wl-card-thumb:hover .wl-glass-overlay {
    background: rgba(15,23,42,0.38);
    backdrop-filter: blur(5px);
    -webkit-backdrop-filter: blur(5px);
  }
  .wl-glass-cta {
    opacity: 0;
    transform: translateY(10px);
    transition: opacity 0.3s ease 0.05s, transform 0.3s ease 0.05s;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
  }
  .wl-card-thumb:hover .wl-glass-cta { opacity: 1; transform: translateY(0); }
  .wl-glass-btn {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    background: color-mix(in oklab, var(--color-surface) 93%, transparent);
    border: none;
    border-radius: 10px;
    padding: 11px 22px;
    font-size: 14px;
    font-weight: 700;
    color: #2563EB;
    cursor: pointer;
    box-shadow: 0 4px 20px rgba(0,0,0,0.2);
    transition: background 0.2s;
    font-family: 'Inter', sans-serif;
  }
  .wl-glass-btn:hover { background: var(--color-surface); }

  /* Placeholder */
  .wl-thumb-placeholder {
    display: flex; flex-direction: column;
    align-items: center; justify-content: center;
    height: 100%; gap: 12px;
  }
  .wl-thumb-icon {
    width: 56px; height: 56px;
    background: linear-gradient(135deg, #2563EB 0%, #14B8A6 100%);
    border-radius: 14px;
    display: flex; align-items: center; justify-content: center;
    font-size: 24px;
  }
  .wl-thumb-placeholder p { font-size: 12px; color: var(--color-slate-400); margin: 0; font-weight: 500; }

  /* Card body */
  .wl-card-body { padding: 16px 18px 18px; }
  .wl-card-name {
    font-size: 15px; font-weight: 700; color: var(--color-slate-900);
    margin: 0 0 4px;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .wl-card-date { font-size: 12px; color: var(--color-slate-400); margin: 0 0 14px; }
  .wl-card-actions { display: flex; gap: 8px; }
  .wl-action-edit {
    flex: 1;
    display: inline-flex; align-items: center; justify-content: center; gap: 6px;
    background: linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%);
    color: #fff; border: none; border-radius: 8px;
    padding: 9px 12px; font-size: 13px; font-weight: 600;
    cursor: pointer; transition: opacity 0.2s, transform 0.2s;
    font-family: 'Inter', sans-serif;
  }
  .wl-action-edit:hover { opacity: 0.9; transform: translateY(-1px); }

  /* [MỚI] Nút tải PDF số — cạnh nút Sửa/Xoá trong wl-card-actions */
  .wl-action-pdf {
    display: inline-flex; align-items: center; justify-content: center;
    background: var(--color-brand-50); border: 1px solid var(--color-brand-200); color: #2563EB;
    border-radius: 8px; padding: 9px 13px;
    font-size: 13px; cursor: pointer; transition: background 0.2s, opacity 0.2s;
    font-family: 'Inter', sans-serif;
  }
  .wl-action-pdf:hover { background: var(--color-brand-100); }
  .wl-action-pdf:disabled { opacity: 0.4; cursor: not-allowed; }

  .wl-action-delete {
    display: inline-flex; align-items: center; justify-content: center;
    background: var(--color-rose-50); border: 1px solid var(--color-rose-200); color: var(--color-rose-600);
    border-radius: 8px; padding: 9px 13px;
    font-size: 13px; cursor: pointer; transition: background 0.2s;
    font-family: 'Inter', sans-serif;
  }
  .wl-action-delete:hover { background: var(--color-rose-100); }

  /* Empty */
  .wl-empty {
    background: var(--color-surface); border: 2px dashed var(--color-brand-200);
    border-radius: 20px; padding: 64px 32px; text-align: center;
  }
  .wl-empty-icon {
    width: 72px; height: 72px;
    background: linear-gradient(135deg, var(--color-brand-50) 0%, var(--color-sky-100) 100%);
    border-radius: 20px; font-size: 32px;
    display: flex; align-items: center; justify-content: center;
    margin: 0 auto 20px; border: 1px solid var(--color-brand-200);
  }
  .wl-empty h3 { font-size: 18px; font-weight: 700; color: var(--color-slate-900); margin: 0 0 8px; }
  .wl-empty p { font-size: 14px; color: var(--color-slate-500); margin: 0 0 24px; max-width: 320px; margin-inline: auto; line-height: 1.6; }
  .wl-empty-cta {
    display: inline-flex; align-items: center; gap: 8px;
    background: linear-gradient(135deg, #2563EB 0%, #14B8A6 100%);
    color: #fff; border: none; border-radius: 12px;
    padding: 13px 28px; font-size: 15px; font-weight: 700;
    cursor: pointer; transition: opacity 0.2s, transform 0.2s;
    box-shadow: 0 4px 18px rgba(37,99,235,0.3);
    font-family: 'Inter', sans-serif;
  }
  .wl-empty-cta:hover { opacity: 0.92; transform: translateY(-1px); }

  /* Skeleton */
  .wl-skeleton {
    background: linear-gradient(90deg, var(--color-slate-100) 25%, var(--color-slate-200) 50%, var(--color-slate-100) 75%);
    background-size: 200% 100%;
    animation: shimmer 1.4s infinite;
    border-radius: 8px;
  }
  @keyframes shimmer { 0%{background-position:200% 0} 100%{background-position:-200% 0} }
  .wl-card-skeleton {
    background: var(--color-surface); border: 1px solid var(--color-slate-200); border-radius: 16px; overflow: hidden;
  }

  /* Responsive */
  @media (max-width: 640px) {
    .wl-hero { padding: 32px 0 60px; }
    .wl-hero h1 { font-size: 26px; }
    .wl-body, .wl-hero-inner, .wl-stats-inner { padding-left: 16px; padding-right: 16px; }
    .wl-grid { grid-template-columns: 1fr 1fr; gap: 14px; }
    .wl-card-thumb { height: 200px; }
  }
  @media (max-width: 400px) {
    .wl-grid { grid-template-columns: 1fr; }
  }

  /* [MỚI] Modal "Nhập từ PDF" */
  .wl-import-body { padding: 24px 28px 28px; }
  .wl-import-hint { font-size: 13px; color: var(--color-slate-500); margin: 0 0 20px; line-height: 1.6; }

  .wl-tpl-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 22px; }
  .wl-tpl-card {
    border: 2px solid var(--color-slate-200); border-radius: 12px; padding: 16px 10px;
    text-align: center; cursor: pointer; transition: all 0.2s ease; background: var(--color-surface);
  }
  .wl-tpl-card:hover { border-color: var(--color-brand-200); background: var(--color-slate-50); }
  .wl-tpl-card.selected {
    border-color: #2563EB;
    background: linear-gradient(135deg, var(--color-brand-50) 0%, var(--color-emerald-50) 100%);
    box-shadow: 0 0 0 1px #2563EB;
  }
  .wl-tpl-card-icon { font-size: 26px; margin-bottom: 8px; }
  .wl-tpl-card-name { font-size: 13px; font-weight: 700; color: var(--color-slate-900); }

  .wl-dropzone {
    border: 2px dashed var(--color-slate-300); border-radius: 12px; padding: 28px 16px;
    text-align: center; cursor: pointer; transition: all 0.2s ease; background: var(--color-slate-50);
  }
  .wl-dropzone:hover { border-color: #2563EB; background: var(--color-brand-50); }
  .wl-dropzone.has-file { border-color: #14B8A6; background: var(--color-teal-50); }
  .wl-dropzone-icon { font-size: 28px; margin-bottom: 8px; }
  .wl-dropzone-text { font-size: 13px; color: var(--color-slate-600); font-weight: 500; }
  .wl-dropzone-filename { font-size: 13px; color: var(--color-slate-900); font-weight: 700; margin-top: 4px; }

  .wl-import-error {
    margin-top: 14px; padding: 10px 14px; border-radius: 8px;
    background: var(--color-red-50); border: 1px solid var(--color-red-200); color: var(--color-red-700); font-size: 13px;
  }

  .wl-import-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 24px; }
  .wl-import-cancel-btn {
    padding: 10px 18px; border-radius: 10px; font-size: 14px; font-weight: 600;
    background: var(--color-slate-100); color: var(--color-slate-600); border: none; cursor: pointer;
  }
  .wl-import-submit-btn {
    padding: 10px 20px; border-radius: 10px; font-size: 14px; font-weight: 700; color: #fff;
    background: linear-gradient(135deg, #2563EB 0%, #14B8A6 100%); border: none; cursor: pointer;
    display: inline-flex; align-items: center; gap: 8px;
  }
  .wl-import-submit-btn:disabled { opacity: 0.5; cursor: not-allowed; }
`;

const SkeletonCard = () => (
  <div className="wl-card-skeleton">
    <div className="wl-skeleton" style={{ height: 290 }} />
    <div style={{ padding: "16px 18px 18px" }}>
      <div
        className="wl-skeleton"
        style={{ height: 16, width: "70%", marginBottom: 8 }}
      />
      <div
        className="wl-skeleton"
        style={{ height: 12, width: "45%", marginBottom: 16 }}
      />
      <div style={{ display: "flex", gap: 8 }}>
        <div
          className="wl-skeleton"
          style={{ height: 36, flex: 1, borderRadius: 8 }}
        />
        <div
          className="wl-skeleton"
          style={{ height: 36, width: 44, borderRadius: 8 }}
        />
      </div>
    </div>
  </div>
);

const CvCard = ({ cv, onEdit, onDelete, onError }) => {
  // Ảnh xem trước và PDF chứa thông tin cá nhân nên không mở công khai: tải qua API kèm token.
  // PDF số (text thật) sinh song song với thumbnail lúc Lưu CV (digitalPdfPath).
  const thumbSrc = useCvThumbnail(cv.id, cv.thumbnailPath);
  const hasPdf = Boolean(cv.digitalPdfPath);

  const handleDownloadPdf = async (e) => {
    e.stopPropagation();
    if (!hasPdf) return;
    try {
      await cvFileService.openCvPdf(cv.id);
    } catch {
      onError(tx("Không mở được file PDF của CV."));
    }
  };

  return (
    <div className="wl-card">
      <div className="wl-card-thumb" onClick={onEdit}>
        {thumbSrc ? (
          <img src={thumbSrc} alt={cv.fileName || "CV"} />
        ) : (
          <div className="wl-thumb-placeholder">
            <div className="wl-thumb-icon">📝</div>
            <p>{tx("Chưa có ảnh xem trước")}</p>
          </div>
        )}
        <div className="wl-glass-overlay">
          <div className="wl-glass-cta">
            <button className="wl-glass-btn" onClick={onEdit}>
              {tx("Chỉnh sửa CV")}
            </button>
          </div>
        </div>
      </div>
      <div className="wl-card-body">
        <h4 className="wl-card-name">{cv.fileName || "CV_Tu_Tao"}</h4>
        <p className="wl-card-date">
          {tx("Cập nhật")}{" "}
          {new Date(cv.createdAt).toLocaleDateString(locale, {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
          })}
        </p>
        <div className="wl-card-actions">
          <button className="wl-action-edit" onClick={onEdit}>
            {tx("Chỉnh sửa")}
          </button>
          <button
            className="wl-action-pdf"
            onClick={handleDownloadPdf}
            disabled={!hasPdf}
            title={hasPdf ? tx("Tải file PDF") : tx("Chưa có PDF số cho CV này")}
          >
            📄
          </button>
          <button
            className="wl-action-delete"
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            title={tx("Xóa CV")}
          >
            🗑️
          </button>
        </div>
      </div>
    </div>
  );
};

// Modal "Nhập CV từ file": PDF có dữ liệu CV ẩn (Worklify / trình tạo CV khác) được khôi phục chính xác,
// PDF thường hoặc ảnh thì hệ thống đọc nội dung (features/candidate/importCvFile). Cùng cơ chế
// prefillData/prefillTemplate với ProfileToCvPicker: CVBuilderPage tự merge vào defaultData của mẫu đã chọn.
const TEMPLATE_ICONS = {
  simple: "📄", harvard: "🎓", professional: "💼", modern: "✨", minimal: "▫️", elegant: "🖋️",
};
// Lấy từ danh sách mẫu chung (templates/registry.js) để mẫu mới tự có ở đây
const IMPORT_TEMPLATES = TEMPLATE_LIST.map((t) => ({
  key: t.id,
  icon: TEMPLATE_ICONS[t.id] || "📄",
  name: t.name.replace(/^Mẫu\s+/, ""),
}));

const ImportPdfModal = ({ isOpen, onClose, userId, navigate }) => {
  const [selectedTemplate, setSelectedTemplate] = useState("simple");
  const [file, setFile] = useState(null);
  const [useAi, setUseAi] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef(null);

  const resetState = () => {
    setSelectedTemplate("simple");
    setFile(null);
    setUseAi(false);
    setError("");
    setIsImporting(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleClose = () => {
    if (isImporting) return; // không cho đóng modal giữa lúc đang gọi API
    resetState();
    onClose();
  };

  const handleFileChange = (e) => {
    const selected = e.target.files?.[0];
    setError("");
    if (selected && !isAcceptedCvFile(selected)) {
      setError(tx("Vui lòng chọn file PDF hoặc ảnh (PNG, JPG, WEBP)."));
      setFile(null);
      return;
    }
    setFile(selected || null);
  };

  const handleSubmit = async () => {
    if (!file) {
      setError(tx("Vui lòng chọn file CV."));
      return;
    }
    setIsImporting(true);
    setError("");
    try {
      const { data, notice } = await importCvFile(userId, file, { useAi });

      resetState();
      onClose();

      navigate("/candidate/cv-builder", {
        state: {
          prefillData: data,
          prefillTemplate: selectedTemplate,
          importNotice: notice,
        },
      });
    } catch (err) {
      console.error("Lỗi khi nhập CV:", err);
      setError(err?.response?.data?.message || tx("Không thể đọc file CV này, vui lòng thử file khác."));
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={tx("Nhập CV từ file")}>
      <div className="wl-import-body">
        <p className="wl-import-hint">
          {tx("Chọn file CV (PDF hoặc ảnh) và mẫu bạn muốn dùng. PDF tải từ Worklify hoặc trình tạo CV có kèm dữ liệu được khôi phục chính xác; CV khác được hệ thống tự đọc nội dung để điền sẵn — bạn kiểm tra và sửa lại trước khi lưu.")}
        </p>

        <div className="wl-tpl-grid">
          {IMPORT_TEMPLATES.map((tpl) => (
            <div
              key={tpl.key}
              className={`wl-tpl-card ${selectedTemplate === tpl.key ? "selected" : ""}`}
              onClick={() => setSelectedTemplate(tpl.key)}
            >
              <div className="wl-tpl-card-icon">{tpl.icon}</div>
              <div className="wl-tpl-card-name">{tpl.name}</div>
            </div>
          ))}
        </div>

        <div
          className={`wl-dropzone ${file ? "has-file" : ""}`}
          onClick={() => fileInputRef.current?.click()}
        >
          <div className="wl-dropzone-icon">{file ? "✅" : "📎"}</div>
          <div className="wl-dropzone-text">
            {file ? tx("Đã chọn file:") : tx("Nhấn để chọn file PDF hoặc ảnh CV")}
          </div>
          {file && <div className="wl-dropzone-filename">{file.name}</div>}
          <input
            ref={fileInputRef}
            type="file"
            accept={CV_FILE_ACCEPT}
            onChange={handleFileChange}
            style={{ display: "none" }}
          />
        </div>

        <label className="flex items-start gap-2 mt-3 text-sm text-slate-600 cursor-pointer select-none">
          <input
            type="checkbox"
            className="mt-0.5"
            checked={useAi}
            disabled={isImporting}
            onChange={(e) => setUseAi(e.target.checked)}
          />
          <span>
            {tx("Đọc kỹ bằng AI")}
            <span className="block text-xs text-slate-400">
              {tx("Dùng khi CV có bố cục lạ. Chậm hơn (có thể mất 1–2 phút); AI chỉ được lấy nội dung có trong file.")}
            </span>
          </span>
        </label>

        {error && <div className="wl-import-error">{error}</div>}

        <div className="wl-import-actions">
          <button className="wl-import-cancel-btn" onClick={handleClose} disabled={isImporting}>
            {tx("Hủy")}
          </button>
          <button className="wl-import-submit-btn" onClick={handleSubmit} disabled={isImporting}>
            {isImporting ? (useAi ? tx("AI đang đọc CV...") : tx("Đang đọc CV...")) : tx("Nhập CV")}
          </button>
        </div>
      </div>
    </Modal>
  );
};

const CVManagerPage = () => {
  const navigate = useNavigate();
  const currentUser = authService?.getCurrentUser
    ? authService.getCurrentUser()
    : null;
  const userId = currentUser?.userId || currentUser?.id;

  const [cvList, setCvList] = useState([]);
  const [isFetching, setIsFetching] = useState(true);
  const [status, setStatus] = useState({ type: null, message: "" });
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const uploadInputRef = useRef(null);

  const MAX_UPLOAD_MB = 10;
  const handleUploadCv = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setStatus({ type: "error", message: tx("Chỉ hỗ trợ CV dạng PDF.") });
      return;
    }
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
      setStatus({ type: "error", message: tx("File vượt quá {{mb}}MB.", { mb: MAX_UPLOAD_MB }) });
      return;
    }
    setIsUploading(true);
    try {
      await candidateService.uploadCv(userId, file);
      setStatus({ type: "success", message: tx("Đã tải CV lên. Bạn có thể chọn CV này khi ứng tuyển.") });
      await loadCvs();
    } catch (err) {
      setStatus({ type: "error", message: err.response?.data?.message || tx("Tải CV lên thất bại.") });
    } finally {
      setIsUploading(false);
    }
  };

  const loadCvs = async () => {
    if (!userId) return;
    try {
      setIsFetching(true);
      const res = await candidateService.getCvs(userId);
      setCvList(Array.isArray(res) ? res : res?.data || []);
      notifyPlanChanged(); // số CV đổi → cập nhật hạn mức
    } catch {
      setStatus({ type: "error", message: tx("Không thể tải danh sách CV.") });
    } finally {
      setIsFetching(false);
    }
  };

  useEffect(() => {
    loadCvs();
  }, [userId]);

  useEffect(() => {
    if (!status.type) return;
    const t = setTimeout(() => setStatus({ type: null, message: "" }), 3500);
    return () => clearTimeout(t);
  }, [status]);

  const generatedCvs = cvList.filter((cv) => cv.isGenerated);
  const uploadedCvs = cvList.filter((cv) => !cv.isGenerated);

  const handleDelete = async (cvId) => {
    if (!window.confirm(tx("Xóa CV này? Thao tác không thể hoàn tác."))) return;
    try {
      await candidateService.deleteCv(userId, cvId);
      setStatus({ type: "success", message: tx("Đã xóa CV thành công.") });
      await loadCvs();
    } catch (err) {
      // 409: CV đang nằm trong đơn ứng tuyển chưa có kết quả (backend giải thích lý do)
      setStatus({
        type: "error",
        message: err.response?.status === 409 && err.response?.data?.message
          ? err.response.data.message
          : tx("Xóa CV thất bại."),
      });
    }
  };

  const showError = (message) => setStatus({ type: "error", message });

  const lastUpdated =
    generatedCvs.length > 0
      ? new Date(
          Math.max(...generatedCvs.map((cv) => new Date(cv.createdAt))),
        ).toLocaleDateString(locale, { day: "2-digit", month: "2-digit" })
      : "—";

  if (!userId)
    return (
      <div
        style={{
          minHeight: "100vh",
          background: "var(--color-brand-50)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <p style={{ color: "var(--color-slate-500)", fontFamily: "Inter, sans-serif" }}>
          {tx("Vui lòng đăng nhập để xem CV của bạn.")}
        </p>
      </div>
    );

  return (
    <>
      <style>{styles}</style>
      <div className="wl-manager">
        {status.type && (
          <div style={{ position: "fixed", top: 24, right: 24, zIndex: 9999 }}>
            <Toast type={status.type} message={status.message} />
          </div>
        )}

        {/* Hạn mức số CV theo gói */}
        <PlanQuotaHint feature="CV_LIMIT" className="mb-3 text-right" />

        {/* Hero */}
        <div className="wl-hero">
          <div className="wl-hero-inner">
            <div className="wl-hero-badge">{tx("✦ CV của tôi")}</div>
            <h1>{tx("Hồ sơ CV của bạn")}</h1>
            <p>
              {tx("Tạo, chỉnh sửa và quản lý CV chuyên nghiệp ngay trên Worklify.")}
            </p>
            <div className="wl-hero-actions">
              <button
                className="wl-btn-primary"
                onClick={() => navigate("/candidate/cv-templates")}
              >
                {tx("+ Tạo CV mới")}
              </button>
              <button
                className="wl-btn-ghost"
                onClick={() => setIsImportModalOpen(true)}
              >
                {tx("📥 Nhập CV từ file")}
              </button>
              <button
                className="wl-btn-ghost"
                onClick={() => uploadInputRef.current?.click()}
                disabled={isUploading}
              >
                {isUploading ? tx("Đang tải lên...") : tx("⬆ Tải CV có sẵn (PDF)")}
              </button>
              <input
                ref={uploadInputRef}
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                onChange={handleUploadCv}
              />
              {!isFetching && generatedCvs.length > 0 && (
                <span className="wl-btn-ghost" style={{ cursor: "default" }}>
                  📄 {generatedCvs.length} {tx("CV đang có")}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Stats strip */}
        <div className="wl-stats-strip">
          <div className="wl-stats-inner">
            <div className="wl-stat">
              <div className="wl-stat-num">
                <span>{generatedCvs.length}</span>
              </div>
              <div className="wl-stat-label">{tx("CV đã tạo")}</div>
            </div>
            <div className="wl-stat">
              <div className="wl-stat-num">
                {generatedCvs.filter((cv) => cv.thumbnailPath).length}
              </div>
              <div className="wl-stat-label">{tx("Có ảnh xem trước")}</div>
            </div>
            {/* [MỚI] Thống kê số CV đã có PDF số — cùng dạng với ô "Có ảnh xem trước" */}
            <div className="wl-stat">
              <div className="wl-stat-num">
                {generatedCvs.filter((cv) => cv.digitalPdfPath).length}
              </div>
              <div className="wl-stat-label">{tx("Có PDF số")}</div>
            </div>
            <div className="wl-stat">
              <div className="wl-stat-num">{lastUpdated}</div>
              <div className="wl-stat-label">{tx("Cập nhật gần nhất")}</div>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="wl-body">
          <div className="wl-section-head">
            <h2 className="wl-section-title">
              <span className="wl-section-title-dot" />
              {tx("CV đã tạo trên Worklify")}
              {!isFetching && generatedCvs.length > 0 && (
                <span className="wl-count-badge">{generatedCvs.length}</span>
              )}
            </h2>
          </div>

          {isFetching ? (
            <div className="wl-grid">
              {[1, 2, 3].map((i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          ) : generatedCvs.length === 0 ? (
            <div className="wl-empty">
              <div className="wl-empty-icon">✨</div>
              <h3>{tx("Chưa có CV nào")}</h3>
              <p>
                {tx("Bắt đầu tạo CV chuyên nghiệp đầu tiên với Worklify CV Builder — miễn phí, đẹp và dễ dùng.")}
              </p>
              <button
                className="wl-empty-cta"
                onClick={() => navigate("/candidate/cv-templates")}
              >
                {tx("✦ Bắt đầu tạo CV")}
              </button>
            </div>
          ) : (
            <div className="wl-grid">
              {generatedCvs.map((cv) => (
                <CvCard
                  key={cv.id}
                  cv={cv}
                  onEdit={() => navigate(`/candidate/cv-builder/${cv.id}`)}
                  onDelete={() => handleDelete(cv.id)}
                  onError={showError}
                />
              ))}
            </div>
          )}

          <div className="wl-section-head" style={{ marginTop: 40 }}>
            <h2 className="wl-section-title">
              <span className="wl-section-title-dot" />
              {tx("CV đã tải lên")}
              {!isFetching && uploadedCvs.length > 0 && (
                <span className="wl-count-badge">{uploadedCvs.length}</span>
              )}
            </h2>
          </div>
          {!isFetching && <UploadedCvList cvs={uploadedCvs} onDelete={handleDelete} onError={showError} />}
        </div>
      </div>

      <ImportPdfModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        userId={userId}
        navigate={navigate}
      />
    </>
  );
};

export default CVManagerPage;
