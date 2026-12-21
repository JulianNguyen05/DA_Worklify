// src/components/candidate-profile/shared/InlineAvatarCard.jsx
import React, { useState, useRef } from 'react';
import { Upload, Loader2 } from 'lucide-react';
import candidateService from '../../../features/candidate/candidateService';
import { getFileUrl } from '../../../utils/fileUrl';
import { tx } from "@/i18n";

const InlineAvatarCard = ({ userId, avatarUrl, onSaved, onToast }) => {
  const [previewUrl, setPreviewUrl] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef(null);

  const displaySrc = previewUrl || getFileUrl(avatarUrl);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPreviewUrl(URL.createObjectURL(file));
    setIsUploading(true);
    try {
      await candidateService.uploadAvatar(userId, file);
      onSaved?.();
    } catch (error) {
      setPreviewUrl(null);
      onToast?.({ type: 'error', message: error.response?.data?.message || tx("Tải ảnh thất bại.") });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        className="group/avatar relative h-28 w-28 overflow-hidden rounded-full border-2 border-dashed border-slate-300 bg-slate-50 transition-colors hover:border-brand-400"
        title={tx("Đổi ảnh")}
      >
        {displaySrc ? (
          <img src={displaySrc} alt="avatar" className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full w-full flex-col items-center justify-center gap-1 text-slate-400">
            <Upload className="h-5 w-5" />
            <span className="text-xs">{tx("Tải ảnh lên")}</span>
          </span>
        )}
        <span className="theme-light absolute inset-0 flex items-center justify-center bg-slate-900/0 transition-colors group-hover/avatar:bg-slate-900/50">
          {isUploading ? (
            <Loader2 className="h-5 w-5 animate-spin text-white" />
          ) : (
            <span className="text-sm font-medium text-white opacity-0 transition-opacity group-hover/avatar:opacity-100">{tx("Đổi ảnh")}</span>
          )}
        </span>
      </button>
      <span className="text-center text-xs text-slate-400">{tx("PNG, JPG, GIF hoặc WebP")}</span>
      <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp" onChange={handleFileChange} className="hidden" />
    </div>
  );
};

export default InlineAvatarCard;
