import { notifyPlanChanged, usePlan, UNLIMITED } from '@/features/subscription/planMeta';
import React, { useState, useEffect, useRef } from "react";
import UploadedCvList from "./UploadedCvList";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowUpRight, Clock, FileDown, FileText, FileUp, LayoutTemplate, Pencil, Plus, Sparkles, Trash2, Upload,
} from "lucide-react";
import Modal from "../../../components/common/Modal";
import Toast from "../../../components/common/Toast";
import candidateService from "../../../features/candidate/candidateService";
import authService from "../../../features/auth/authService";
import { TEMPLATE_LIST } from "../../../components/cv-builder/templates/registry";
import { importCvFile, isAcceptedCvFile, CV_FILE_ACCEPT } from "@/features/candidate/importCvFile";
import { tx } from "@/i18n";
import cvFileService, { useCvThumbnail } from "@/features/files/cvFileService";
import { confirmDialog } from '@/components/common/ConfirmDialog';
import { formatDate, formatDayMonth } from '@/utils/formatDate';

const styles = `
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');

  .wl-manager * { box-sizing: border-box; font-family: 'Inter', sans-serif; }

  .wl-manager {
    min-height: 100vh;
    background: var(--color-slate-50);
    padding-bottom: 64px;
  }
  .wl-wrap { max-width: 1180px; margin: 0 auto; padding: 0 32px; }

  /* Hero: banner gradient tối ở cả hai chế độ (khối có class theme-light để giữ bảng màu gốc) */
  .wl-hero {
    background: linear-gradient(120deg, var(--color-brand-800) 0%, var(--color-brand-600) 50%, var(--color-accent-600) 100%);
    padding: 40px 0 92px;
    position: relative;
    overflow: hidden;
    color: white;
  }
  .wl-hero::before {
    content: '';
    position: absolute;
    top: -120px; right: -80px;
    width: 380px; height: 380px;
    background: color-mix(in oklab, white 7%, transparent);
    border-radius: 50%;
  }
  .wl-hero-grid {
    position: relative;
    z-index: 1;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 300px;
    gap: 40px;
    align-items: center;
  }
  .wl-hero-badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    background: color-mix(in oklab, white 14%, transparent);
    border: 1px solid color-mix(in oklab, white 24%, transparent);
    border-radius: 999px;
    padding: 4px 12px;
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    margin-bottom: 14px;
  }
  .wl-hero h1 {
    font-size: 32px;
    font-weight: 800;
    margin: 0 0 8px;
    letter-spacing: -0.5px;
    line-height: 1.2;
    color: white;
  }
  .wl-hero-sub {
    color: color-mix(in oklab, white 82%, transparent);
    font-size: 15px;
    margin: 0;
    max-width: 520px;
    line-height: 1.6;
  }
  .wl-hero-actions {
    margin-top: 26px;
    display: flex;
    gap: 10px;
    align-items: center;
    flex-wrap: wrap;
  }
  .wl-btn-primary, .wl-btn-secondary {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 14px;
    border-radius: 10px;
    cursor: pointer;
    transition: transform 0.2s, box-shadow 0.2s, background 0.2s;
    white-space: nowrap;
  }
  .wl-btn-primary {
    background: white;
    color: var(--color-brand-700);
    font-weight: 700;
    padding: 11px 20px;
    border: none;
    box-shadow: 0 6px 18px -6px rgb(15 23 42 / 0.45);
  }
  .wl-btn-primary:hover { transform: translateY(-1px); box-shadow: 0 10px 24px -8px rgb(15 23 42 / 0.5); }
  .wl-btn-secondary {
    background: color-mix(in oklab, white 10%, transparent);
    color: white;
    font-weight: 600;
    padding: 10px 16px;
    border: 1px solid color-mix(in oklab, white 30%, transparent);
  }
  .wl-btn-secondary:hover { background: color-mix(in oklab, white 18%, transparent); }
  .wl-btn-secondary:disabled { opacity: 0.6; cursor: wait; }

  /* Ô hạn mức trong hero */
  .wl-quota {
    background: color-mix(in oklab, white 12%, transparent);
    border: 1px solid color-mix(in oklab, white 22%, transparent);
    border-radius: 16px;
    padding: 20px 22px;
    backdrop-filter: blur(6px);
  }
  .wl-quota-label {
    font-size: 12px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase;
    color: color-mix(in oklab, white 78%, transparent);
  }
  .wl-quota-num { font-size: 34px; font-weight: 800; line-height: 1.1; margin-top: 6px; color: white; }
  .wl-quota-num small { font-size: 16px; font-weight: 600; color: color-mix(in oklab, white 72%, transparent); }
  .wl-quota-bar {
    height: 6px; border-radius: 999px; margin: 12px 0 10px;
    background: color-mix(in oklab, white 22%, transparent); overflow: hidden;
  }
  .wl-quota-bar > span { display: block; height: 100%; border-radius: inherit; background: white; }
  .wl-quota-bar.full > span { background: var(--color-amber-300); }
  .wl-quota-foot {
    display: flex; justify-content: space-between; align-items: center; gap: 8px;
    font-size: 13px; color: color-mix(in oklab, white 82%, transparent);
  }
  .wl-quota-foot a {
    display: inline-flex; align-items: center; gap: 3px;
    color: white; font-weight: 700; text-decoration: none;
  }
  .wl-quota-foot a:hover { text-decoration: underline; }

  /* Thống kê: hàng thẻ nổi đè lên mép dưới hero */
  .wl-stats {
    position: relative;
    z-index: 2;
    margin-top: -56px;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 16px;
  }
  .wl-stat {
    display: flex; align-items: center; gap: 14px;
    background: var(--color-surface);
    border: 1px solid var(--color-slate-200);
    border-radius: 14px;
    padding: 16px 18px;
    box-shadow: var(--shadow-raised);
  }
  .wl-stat-icon {
    width: 40px; height: 40px; border-radius: 10px; flex-shrink: 0;
    display: flex; align-items: center; justify-content: center;
  }
  .wl-stat-icon.brand { background: var(--color-brand-50); color: var(--color-brand-600); }
  .wl-stat-icon.rose { background: var(--color-rose-50); color: var(--color-rose-600); }
  .wl-stat-icon.emerald { background: var(--color-emerald-50); color: var(--color-emerald-600); }
  .wl-stat-icon.amber { background: var(--color-amber-50); color: var(--color-amber-600); }
  .wl-stat-num { font-size: 22px; font-weight: 800; color: var(--color-slate-900); line-height: 1.1; }
  .wl-stat-label { font-size: 13px; color: var(--color-slate-500); font-weight: 500; margin-top: 2px; }

  /* Nội dung */
  .wl-body { padding-top: 40px; }
  .wl-section + .wl-section { margin-top: 44px; }
  .wl-section-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 16px;
    margin-bottom: 18px;
  }
  .wl-section-title {
    font-size: 19px;
    font-weight: 700;
    color: var(--color-slate-900);
    margin: 0;
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .wl-section-desc { font-size: 13px; color: var(--color-slate-500); margin: 4px 0 0; }
  .wl-count-badge {
    background: var(--color-brand-50);
    color: var(--color-brand-700);
    border: 1px solid var(--color-brand-200);
    font-size: 12px;
    font-weight: 700;
    padding: 1px 9px;
    border-radius: 999px;
  }

  /* Lưới thẻ CV */
  .wl-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(236px, 1fr));
    gap: 20px;
  }

  .wl-card {
    background: var(--color-surface);
    border: 1px solid var(--color-slate-200);
    border-radius: 16px;
    overflow: hidden;
    box-shadow: var(--shadow-card);
    display: flex;
    flex-direction: column;
    transition: box-shadow 0.25s, border-color 0.25s, transform 0.25s;
  }
  .wl-card:hover {
    box-shadow: var(--shadow-raised);
    border-color: var(--color-brand-300);
    transform: translateY(-2px);
  }

  /* Ảnh xem trước: luôn sáng như tờ giấy (theme-light) */
  .wl-card-thumb {
    height: 280px;
    background: var(--color-slate-100);
    border-bottom: 1px solid var(--color-slate-200);
    padding: 16px 18px 0;
    position: relative;
    overflow: hidden;
    cursor: pointer;
  }
  .wl-paper {
    height: 100%;
    background: white;
    border-radius: 6px 6px 0 0;
    box-shadow: 0 2px 10px rgb(15 23 42 / 0.12);
    overflow: hidden;
  }
  .wl-paper img {
    width: 100%; height: 100%;
    object-fit: cover;
    object-position: top;
    display: block;
    transition: transform 0.35s ease;
  }
  .wl-card:hover .wl-paper img { transform: scale(1.03); }

  /* Trang giấy phác hoạ khi chưa có ảnh xem trước */
  .wl-sketch { padding: 18px 16px; display: flex; flex-direction: column; gap: 7px; }
  .wl-sketch-head { display: flex; gap: 10px; align-items: center; margin-bottom: 6px; }
  .wl-sketch-avatar { width: 34px; height: 34px; border-radius: 50%; background: var(--color-brand-100); flex-shrink: 0; }
  .wl-sketch-line { height: 7px; border-radius: 4px; background: var(--color-slate-200); }
  .wl-sketch-line.title { height: 9px; background: var(--color-brand-200); }
  .wl-sketch-line.section { height: 6px; width: 34%; background: var(--color-brand-300); margin-top: 8px; }
  .wl-sketch-note {
    margin-top: 12px; align-self: center;
    font-size: 11px; font-weight: 600; color: var(--color-slate-500);
    background: var(--color-slate-100); border: 1px solid var(--color-slate-200);
    border-radius: 999px; padding: 3px 10px;
  }

  .wl-glass-overlay {
    position: absolute;
    inset: 0;
    background: rgb(15 23 42 / 0);
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background 0.3s;
  }
  .wl-card-thumb:hover .wl-glass-overlay { background: rgb(15 23 42 / 0.4); }
  .wl-glass-btn {
    opacity: 0;
    transform: translateY(8px);
    display: inline-flex;
    align-items: center;
    gap: 7px;
    background: white;
    border: none;
    border-radius: 10px;
    padding: 10px 18px;
    font-size: 14px;
    font-weight: 700;
    color: var(--color-brand-700);
    cursor: pointer;
    box-shadow: 0 4px 20px rgb(0 0 0 / 0.2);
    transition: opacity 0.25s, transform 0.25s;
  }
  .wl-card-thumb:hover .wl-glass-btn, .wl-glass-btn:focus-visible { opacity: 1; transform: translateY(0); }

  .wl-card-body { padding: 14px 16px 16px; display: flex; flex-direction: column; flex: 1; }
  .wl-card-name {
    font-size: 15px; font-weight: 700; color: var(--color-slate-900);
    margin: 0 0 4px;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .wl-card-date {
    display: flex; align-items: center; gap: 5px;
    font-size: 12px; color: var(--color-slate-500); margin: 0 0 14px;
  }
  .wl-card-actions { display: flex; gap: 8px; margin-top: auto; }
  .wl-action-edit {
    flex: 1;
    display: inline-flex; align-items: center; justify-content: center; gap: 6px;
    background: var(--color-brand-600);
    color: white; border: none; border-radius: 9px;
    padding: 9px 12px; font-size: 13px; font-weight: 600;
    cursor: pointer; transition: background 0.2s;
  }
  .wl-action-edit:hover { background: var(--color-brand-700); }
  .wl-action-icon {
    display: inline-flex; align-items: center; justify-content: center;
    width: 38px; flex-shrink: 0;
    background: var(--color-surface); border: 1px solid var(--color-slate-200); color: var(--color-slate-600);
    border-radius: 9px; cursor: pointer; transition: background 0.2s, color 0.2s, border-color 0.2s;
  }
  .wl-action-icon:hover { background: var(--color-brand-50); border-color: var(--color-brand-200); color: var(--color-brand-700); }
  .wl-action-icon.danger:hover { background: var(--color-rose-50); border-color: var(--color-rose-200); color: var(--color-rose-600); }
  .wl-action-icon:disabled { opacity: 0.4; cursor: not-allowed; background: var(--color-surface); color: var(--color-slate-500); border-color: var(--color-slate-200); }

  /* Ô "Tạo CV mới" ở cuối lưới */
  .wl-new-card {
    border: 2px dashed var(--color-slate-300);
    border-radius: 16px;
    min-height: 360px;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    gap: 10px; padding: 24px; text-align: center;
    transition: border-color 0.2s, background 0.2s;
  }
  .wl-new-card:hover { border-color: var(--color-brand-400); background: var(--color-brand-50); }
  .wl-new-icon {
    width: 52px; height: 52px; border-radius: 14px;
    background: var(--color-brand-50); color: var(--color-brand-600); border: 1px solid var(--color-brand-200);
    display: flex; align-items: center; justify-content: center;
  }
  .wl-new-card h4 { font-size: 15px; font-weight: 700; color: var(--color-slate-900); margin: 4px 0 0; }
  .wl-new-card p { font-size: 13px; color: var(--color-slate-500); margin: 0 0 6px; line-height: 1.5; }
  .wl-new-card .wl-link-btn {
    background: none; border: none; cursor: pointer; padding: 4px 6px;
    font-size: 13px; font-weight: 600; color: var(--color-brand-600);
    display: inline-flex; align-items: center; gap: 6px;
  }
  .wl-new-card .wl-link-btn:hover { text-decoration: underline; }
  .wl-solid-btn {
    display: inline-flex; align-items: center; gap: 7px;
    background: var(--color-brand-600); color: white; border: none; border-radius: 10px;
    padding: 10px 18px; font-size: 14px; font-weight: 700; cursor: pointer;
    transition: background 0.2s;
  }
  .wl-solid-btn:hover { background: var(--color-brand-700); }

  /* Trạng thái rỗng: ba cách bắt đầu */
  .wl-empty {
    background: var(--color-surface);
    border: 1px solid var(--color-slate-200);
    border-radius: 18px;
    box-shadow: var(--shadow-card);
    padding: 36px 32px;
    text-align: center;
  }
  .wl-empty h3 { font-size: 18px; font-weight: 700; color: var(--color-slate-900); margin: 0 0 6px; }
  .wl-empty > p { font-size: 14px; color: var(--color-slate-500); margin: 0 auto 24px; max-width: 460px; line-height: 1.6; }
  .wl-empty-options { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; text-align: left; }
  .wl-empty-option {
    display: flex; flex-direction: column; align-items: flex-start; gap: 8px; text-align: left;
    background: var(--color-slate-50); border: 1px solid var(--color-slate-200);
    border-radius: 14px; padding: 18px; cursor: pointer;
    transition: border-color 0.2s, background 0.2s, transform 0.2s;
    color: inherit; font: inherit;
  }
  .wl-empty-option:hover { border-color: var(--color-brand-300); background: var(--color-brand-50); transform: translateY(-1px); }
  .wl-empty-option.featured { border-color: var(--color-brand-300); background: var(--color-brand-50); }
  .wl-empty-option:disabled { opacity: 0.6; cursor: wait; }
  .wl-empty-option strong { font-size: 14px; color: var(--color-slate-900); }
  .wl-empty-option span { font-size: 13px; color: var(--color-slate-500); line-height: 1.5; }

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
  @media (max-width: 960px) {
    .wl-hero-grid { grid-template-columns: 1fr; gap: 24px; }
    .wl-quota { max-width: 420px; }
    .wl-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
  @media (max-width: 640px) {
    .wl-wrap { padding: 0 16px; }
    .wl-hero { padding: 28px 0 80px; }
    .wl-hero h1 { font-size: 25px; }
    .wl-hero-actions > * { flex: 1 1 auto; justify-content: center; }
    .wl-stats { gap: 10px; }
    .wl-stat { padding: 12px; gap: 10px; }
    .wl-stat-icon { width: 34px; height: 34px; }
    .wl-stat-num { font-size: 18px; }
    .wl-stat-label { font-size: 12px; }
    .wl-grid { grid-template-columns: 1fr 1fr; gap: 12px; }
    .wl-card-thumb { height: 200px; padding: 12px 12px 0; }
    .wl-new-card { min-height: 260px; }
    .wl-empty { padding: 28px 18px; }
    .wl-empty-options { grid-template-columns: 1fr; }
  }
  @media (max-width: 420px) {
    .wl-grid { grid-template-columns: 1fr; }
  }
  /* Modal "Nhập từ PDF" */
  .wl-import-body { padding: 24px 28px 28px; }
  .wl-import-hint { font-size: 13px; color: var(--color-slate-500); margin: 0 0 20px; line-height: 1.6; }

  .wl-tpl-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 22px; }
  .wl-tpl-card {
    border: 2px solid var(--color-slate-200); border-radius: 12px; padding: 16px 10px;
    text-align: center; cursor: pointer; transition: all 0.2s ease; background: var(--color-surface);
  }
  .wl-tpl-card:hover { border-color: var(--color-brand-200); background: var(--color-slate-50); }
  .wl-tpl-card.selected {
    border-color: var(--color-brand-600);
    background: linear-gradient(135deg, var(--color-brand-50) 0%, var(--color-emerald-50) 100%);
    box-shadow: 0 0 0 1px var(--color-brand-600);
  }
  .wl-tpl-card-icon { font-size: 26px; margin-bottom: 8px; }
  .wl-tpl-card-name { font-size: 13px; font-weight: 700; color: var(--color-slate-900); }

  .wl-dropzone {
    border: 2px dashed var(--color-slate-300); border-radius: 12px; padding: 28px 16px;
    text-align: center; cursor: pointer; transition: all 0.2s ease; background: var(--color-slate-50);
  }
  .wl-dropzone:hover { border-color: var(--color-brand-600); background: var(--color-brand-50); }
  .wl-dropzone.has-file { border-color: var(--color-accent-500); background: var(--color-teal-50); }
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
    padding: 10px 20px; border-radius: 10px; font-size: 14px; font-weight: 700; color: white;
    background: linear-gradient(135deg, var(--color-brand-600) 0%, var(--color-accent-500) 100%); border: none; cursor: pointer;
    display: inline-flex; align-items: center; gap: 8px;
  }
  .wl-import-submit-btn:disabled { opacity: 0.5; cursor: not-allowed; }
`;

const SkeletonCard = () => (
  <div className="wl-card-skeleton">
    <div className="wl-skeleton" style={{ height: 280, borderRadius: 0 }} />
    <div style={{ padding: "14px 16px 16px" }}>
      <div className="wl-skeleton" style={{ height: 16, width: "70%", marginBottom: 8 }} />
      <div className="wl-skeleton" style={{ height: 12, width: "45%", marginBottom: 16 }} />
      <div style={{ display: "flex", gap: 8 }}>
        <div className="wl-skeleton" style={{ height: 36, flex: 1 }} />
        <div className="wl-skeleton" style={{ height: 36, width: 38 }} />
        <div className="wl-skeleton" style={{ height: 36, width: 38 }} />
      </div>
    </div>
  </div>
);

// Trang giấy phác hoạ thay cho ảnh xem trước (CV chưa lưu lại lần nào sau khi có tính năng ảnh xem trước)
const PaperSketch = () => (
  <div className="wl-sketch" aria-hidden="true">
    <div className="wl-sketch-head">
      <div className="wl-sketch-avatar" />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6 }}>
        <div className="wl-sketch-line title" style={{ width: "70%" }} />
        <div className="wl-sketch-line" style={{ width: "45%" }} />
      </div>
    </div>
    <div className="wl-sketch-line section" />
    <div className="wl-sketch-line" style={{ width: "95%" }} />
    <div className="wl-sketch-line" style={{ width: "82%" }} />
    <div className="wl-sketch-line section" />
    <div className="wl-sketch-line" style={{ width: "90%" }} />
    <div className="wl-sketch-line" style={{ width: "76%" }} />
    <div className="wl-sketch-line" style={{ width: "86%" }} />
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
      <div className="wl-card-thumb theme-light" onClick={onEdit}>
        <div className="wl-paper">
          {thumbSrc ? (
            <img src={thumbSrc} alt={cv.fileName || "CV"} />
          ) : (
            <>
              <PaperSketch />
              <div style={{ display: "flex", justifyContent: "center" }}>
                <span className="wl-sketch-note">{tx("Chưa có ảnh xem trước")}</span>
              </div>
            </>
          )}
        </div>
        <div className="wl-glass-overlay">
          <button
            type="button"
            className="wl-glass-btn"
            onClick={(e) => {
              e.stopPropagation();
              onEdit();
            }}
          >
            <Pencil size={15} /> {tx("Chỉnh sửa CV")}
          </button>
        </div>
      </div>
      <div className="wl-card-body">
        <h4 className="wl-card-name" title={cv.fileName || "CV_Tu_Tao"}>{cv.fileName || "CV_Tu_Tao"}</h4>
        <p className="wl-card-date">
          <Clock size={13} />
          {tx("Cập nhật")}{" "}
          {formatDate(cv.createdAt)}
        </p>
        <div className="wl-card-actions">
          <button type="button" className="wl-action-edit" onClick={onEdit}>
            <Pencil size={14} /> {tx("Chỉnh sửa")}
          </button>
          <button
            type="button"
            className="wl-action-icon"
            onClick={handleDownloadPdf}
            disabled={!hasPdf}
            title={hasPdf ? tx("Tải file PDF") : tx("Chưa có PDF số cho CV này")}
            aria-label={hasPdf ? tx("Tải file PDF") : tx("Chưa có PDF số cho CV này")}
          >
            <FileDown size={16} />
          </button>
          <button
            type="button"
            className="wl-action-icon danger"
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            title={tx("Xóa CV")}
            aria-label={tx("Xóa CV")}
          >
            <Trash2 size={16} />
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
  const { plan } = usePlan();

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
    if (!(await confirmDialog({ title: tx("Xóa CV"), message: tx("Xóa CV này? Thao tác không thể hoàn tác."), confirmText: tx("Xóa"), danger: true }))) return;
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
      // Chuỗi ISO cùng định dạng nên so theo thứ tự chữ là đúng thứ tự thời gian
      ? formatDayMonth(generatedCvs.map((cv) => cv.createdAt).filter(Boolean).sort().at(-1), "—")
      : "—";

  if (!userId)
    return (
      <div
        style={{
          minHeight: "100vh",
          background: "var(--color-slate-50)",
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

  const goTemplates = () => navigate("/candidate/cv-templates");
  const openImport = () => setIsImportModalOpen(true);
  const openUpload = () => uploadInputRef.current?.click();

  // Hạn mức số CV theo gói (ứng viên chưa có dữ liệu gói thì chỉ hiện số CV đang có)
  const cvLimit = plan?.limits?.CV_LIMIT;
  const cvUsed = plan?.usage?.CV_LIMIT ?? cvList.length;
  const limited = cvLimit !== undefined && cvLimit !== UNLIMITED;
  const quotaFull = limited && cvUsed >= cvLimit;
  const quotaPercent = limited && cvLimit > 0 ? Math.min(100, Math.round((cvUsed / cvLimit) * 100)) : 0;

  return (
    <>
      <style>{styles}</style>
      <div className="wl-manager">
        {status.type && (
          <div style={{ position: "fixed", top: 24, right: 24, zIndex: 9999 }}>
            <Toast type={status.type} message={status.message} />
          </div>
        )}

        <input
          ref={uploadInputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={handleUploadCv}
        />

        {/* Hero */}
        <div className="wl-hero theme-light">
          <div className="wl-wrap wl-hero-grid">
            <div>
              <div className="wl-hero-badge">
                <Sparkles size={13} /> {tx("CV của tôi")}
              </div>
              <h1>{tx("Hồ sơ CV của bạn")}</h1>
              <p className="wl-hero-sub">
                {tx("Tạo, chỉnh sửa và quản lý CV chuyên nghiệp ngay trên Worklify.")}
              </p>
              <div className="wl-hero-actions">
                <button type="button" className="wl-btn-primary" onClick={goTemplates}>
                  <Plus size={17} /> {tx("Tạo CV mới")}
                </button>
                <button type="button" className="wl-btn-secondary" onClick={openImport}>
                  <FileUp size={16} /> {tx("Nhập CV từ file")}
                </button>
                <button
                  type="button"
                  className="wl-btn-secondary"
                  onClick={openUpload}
                  disabled={isUploading}
                >
                  <Upload size={16} /> {isUploading ? tx("Đang tải lên...") : tx("Tải CV có sẵn (PDF)")}
                </button>
              </div>
            </div>

            <div className="wl-quota">
              <div className="wl-quota-label">{tx("Số CV lưu được")}</div>
              <div className="wl-quota-num">
                {cvUsed}
                {limited && <small> / {cvLimit}</small>}
              </div>
              {limited && (
                <div className={`wl-quota-bar${quotaFull ? " full" : ""}`}>
                  <span style={{ width: `${quotaPercent}%` }} />
                </div>
              )}
              <div className="wl-quota-foot" style={limited ? undefined : { marginTop: 10 }}>
                <span>
                  {!limited
                    ? tx("Không giới hạn số CV")
                    : quotaFull
                      ? tx("Đã dùng hết số CV của gói")
                      : tx("Còn {{n}} CV có thể tạo", { n: cvLimit - cvUsed })}
                </span>
                {limited && (
                  <Link to="/pricing">
                    {tx("Nâng cấp")} <ArrowUpRight size={14} />
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="wl-wrap">
          {/* Thống kê */}
          <div className="wl-stats">
            <div className="wl-stat">
              <div className="wl-stat-icon brand"><LayoutTemplate size={19} /></div>
              <div>
                <div className="wl-stat-num">{isFetching ? "…" : generatedCvs.length}</div>
                <div className="wl-stat-label">{tx("CV tạo trên Worklify")}</div>
              </div>
            </div>
            <div className="wl-stat">
              <div className="wl-stat-icon rose"><FileText size={19} /></div>
              <div>
                <div className="wl-stat-num">{isFetching ? "…" : uploadedCvs.length}</div>
                <div className="wl-stat-label">{tx("CV tải lên")}</div>
              </div>
            </div>
            <div className="wl-stat">
              <div className="wl-stat-icon emerald"><FileDown size={19} /></div>
              <div>
                <div className="wl-stat-num">
                  {isFetching ? "…" : generatedCvs.filter((cv) => cv.digitalPdfPath).length}
                </div>
                <div className="wl-stat-label">{tx("Có PDF số")}</div>
              </div>
            </div>
            <div className="wl-stat">
              <div className="wl-stat-icon amber"><Clock size={19} /></div>
              <div>
                <div className="wl-stat-num">{isFetching ? "…" : lastUpdated}</div>
                <div className="wl-stat-label">{tx("Cập nhật gần nhất")}</div>
              </div>
            </div>
          </div>

          <div className="wl-body">
            <section className="wl-section">
              <div className="wl-section-head">
                <div>
                  <h2 className="wl-section-title">
                    {tx("CV đã tạo trên Worklify")}
                    {!isFetching && generatedCvs.length > 0 && (
                      <span className="wl-count-badge">{generatedCvs.length}</span>
                    )}
                  </h2>
                  <p className="wl-section-desc">
                    {tx("Chỉnh sửa bằng trình tạo CV, tải PDF hoặc dùng để ứng tuyển.")}
                  </p>
                </div>
              </div>

              {isFetching ? (
                <div className="wl-grid">
                  {[1, 2, 3].map((i) => (
                    <SkeletonCard key={i} />
                  ))}
                </div>
              ) : generatedCvs.length === 0 ? (
                <div className="wl-empty">
                  <h3>{tx("Chưa có CV nào")}</h3>
                  <p>{tx("Chọn một cách để bắt đầu. Bạn có thể sửa mọi nội dung trong trình tạo CV.")}</p>
                  <div className="wl-empty-options">
                    <button type="button" className="wl-empty-option featured" onClick={goTemplates}>
                      <div className="wl-stat-icon brand"><LayoutTemplate size={19} /></div>
                      <strong>{tx("Tạo từ mẫu")}</strong>
                      <span>{tx("Chọn mẫu CV rồi điền thông tin, có thể lấy sẵn từ hồ sơ của bạn.")}</span>
                    </button>
                    <button type="button" className="wl-empty-option" onClick={openImport}>
                      <div className="wl-stat-icon emerald"><FileUp size={19} /></div>
                      <strong>{tx("Nhập CV từ file")}</strong>
                      <span>{tx("Đọc CV PDF hoặc ảnh bạn đang có rồi điền vào mẫu để chỉnh sửa.")}</span>
                    </button>
                    <button type="button" className="wl-empty-option" onClick={openUpload} disabled={isUploading}>
                      <div className="wl-stat-icon rose"><Upload size={19} /></div>
                      <strong>{tx("Tải CV có sẵn (PDF)")}</strong>
                      <span>{tx("Dùng nguyên file PDF để ứng tuyển, không cần chỉnh sửa.")}</span>
                    </button>
                  </div>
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
                  <div className="wl-new-card">
                    <div className="wl-new-icon"><Plus size={24} /></div>
                    <h4>{tx("Tạo thêm CV")}</h4>
                    <p>{tx("Mỗi vị trí ứng tuyển nên có một CV riêng.")}</p>
                    <button type="button" className="wl-solid-btn" onClick={goTemplates}>
                      <LayoutTemplate size={16} /> {tx("Chọn mẫu CV")}
                    </button>
                    <button type="button" className="wl-link-btn" onClick={openImport}>
                      <FileUp size={14} /> {tx("hoặc nhập từ file")}
                    </button>
                  </div>
                </div>
              )}
            </section>

            <section className="wl-section">
              <div className="wl-section-head">
                <div>
                  <h2 className="wl-section-title">
                    {tx("CV đã tải lên")}
                    {!isFetching && uploadedCvs.length > 0 && (
                      <span className="wl-count-badge">{uploadedCvs.length}</span>
                    )}
                  </h2>
                  <p className="wl-section-desc">
                    {tx("File PDF bạn tải lên để ứng tuyển, không sửa được trên trình tạo CV.")}
                  </p>
                </div>
              </div>
              {!isFetching && (
                <UploadedCvList
                  cvs={uploadedCvs}
                  onDelete={handleDelete}
                  onError={showError}
                  onUpload={openUpload}
                  isUploading={isUploading}
                />
              )}
            </section>
          </div>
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
