// src/components/cv-builder/shared/EditableAvatar.jsx
import React, { useEffect, useRef, useState } from 'react';
import { avatarSrc } from './defaultAvatar';
import { tx } from "@/i18n";

/**
 * Ảnh đại diện trong CV: bấm "Sửa ảnh" để chọn ảnh, kéo các nút ở góc / cạnh để đổi kích thước
 * (lưu customW/customH vào data). Tách từ HarvardTemplate để các mẫu tạo bằng createStyledTemplate
 * dùng chung; hành vi giống hệt.
 */
export default function EditableAvatar({
  data, settings, primaryColor, isHighlighted, sectionId, onUpdateSectionData,
  borderColor = '#d1d5db', align = 'center',
}) {
  const defaultW = settings?.avatarSize || 100;
  const defaultH = settings?.avatarShape === 'circle' ? defaultW : defaultW * 1.25;

  const [dims, setDims] = useState({ w: data?.customW || defaultW, h: data?.customH || defaultH });
  const [isHovered, setIsHovered] = useState(false);
  const outerRef = useRef(null);
  const maxWRef = useRef(400);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (data?.customW || data?.customH) {
      setDims({ w: data.customW || defaultW, h: data.customH || defaultH });
    }
  }, [data?.customW, data?.customH]);

  // Không cho ảnh rộng hơn cột chứa nó (khi người dùng đổi tỉ lệ cột ở tab Bố cục)
  useEffect(() => {
    const colEl = outerRef.current?.parentElement;
    if (!colEl) return undefined;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const newMaxW = Math.max(60, entry.contentRect.width - 16);
        maxWRef.current = newMaxW;
        setDims((prev) => {
          const clampedW = Math.min(prev.w, newMaxW);
          if (clampedW !== prev.w) {
            setTimeout(() => onUpdateSectionData(sectionId, { ...data, customW: clampedW, customH: prev.h }), 0);
            return { ...prev, w: clampedW };
          }
          return prev;
        });
      }
    });
    observer.observe(colEl);
    return () => observer.disconnect();
  }, [sectionId, data, onUpdateSectionData]);

  const isCircle = settings?.avatarShape === 'circle';
  const pc = primaryColor || '#111827';

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => onUpdateSectionData(sectionId, { ...data, url: reader.result });
    reader.readAsDataURL(file);
  };

  const handleResizeMouseDown = (e, dirX, dirY) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const startW = dims.w;
    const startH = dims.h;
    const maxW = maxWRef.current;

    const onMouseMove = (moveEvent) => {
      const dx = (moveEvent.clientX - startX) * dirX;
      const dy = (moveEvent.clientY - startY) * dirY;
      setDims({
        w: dirX !== 0 ? Math.max(60, Math.min(maxW, startW + dx)) : startW,
        h: dirY !== 0 ? Math.max(60, Math.min(500, startH + dy)) : startH,
      });
    };
    const onMouseUp = () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
      setDims((final) => {
        onUpdateSectionData(sectionId, { ...data, customW: final.w, customH: final.h });
        return final;
      });
    };
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  };

  const displayW = dims.w;
  const displayH = isCircle ? dims.w : dims.h;
  const borderRadius = isCircle ? '50%' : '4px';

  const handles = [
    { dirX: -1, dirY: -1, cursor: 'nwse-resize', style: { top: -10, left: -10 } },
    { dirX: 1, dirY: -1, cursor: 'nesw-resize', style: { top: -10, right: -10 } },
    { dirX: 1, dirY: 1, cursor: 'nwse-resize', style: { bottom: -10, right: -10 } },
    { dirX: -1, dirY: 1, cursor: 'nesw-resize', style: { bottom: -10, left: -10 } },
    { dirX: 0, dirY: -1, cursor: 'ns-resize', style: { top: -10, left: '50%', transform: 'translateX(-50%)' } },
    { dirX: 0, dirY: 1, cursor: 'ns-resize', style: { bottom: -10, left: '50%', transform: 'translateX(-50%)' } },
    { dirX: -1, dirY: 0, cursor: 'ew-resize', style: { left: -10, top: '50%', transform: 'translateY(-50%)' } },
    { dirX: 1, dirY: 0, cursor: 'ew-resize', style: { right: -10, top: '50%', transform: 'translateY(-50%)' } },
  ];
  const activeHandles = isCircle ? handles.slice(0, 4).map((h) => ({ ...h, dirY: h.dirX })) : handles;

  return (
    <div
      ref={outerRef}
      className={`flex ${align === 'left' ? 'justify-start' : 'justify-center'} mb-3 transition-all`}
      style={{ outline: `2px dashed ${isHighlighted ? pc : 'transparent'}`, outlineOffset: '6px', borderRadius: '4px' }}
    >
      <div
        className="relative"
        style={{ width: `${displayW}px`, height: `${displayH}px`, flexShrink: 0 }}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        <img
          src={avatarSrc(data?.url)}
          alt="Avatar"
          style={{
            width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center top',
            borderRadius, display: 'block', border: `2px solid ${borderColor}`,
          }}
        />
        {isHovered && (
          <div className="absolute inset-0 pointer-events-none"
            style={{ borderRadius, border: `2px dashed ${pc}`, boxSizing: 'border-box' }} />
        )}
        {isHovered && (
          <button
            onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}
            className="absolute bottom-2 text-white px-3 py-1 rounded-full flex items-center justify-center gap-1.5 text-[11px] font-medium z-10 shadow w-max cursor-pointer"
            style={{ background: pc, left: '50%', transform: 'translateX(-50%)' }}
          >
            {tx("Sửa ảnh")}
          </button>
        )}
        {isHovered && activeHandles.map((h, i) => (
          <div key={i}
            onMouseDown={(e) => handleResizeMouseDown(e, h.dirX, h.dirY)}
            style={{ position: 'absolute', cursor: h.cursor, zIndex: 30, width: 10, height: 10, background: pc, borderRadius: 2, ...h.style }}
          />
        ))}
        <input type="file" ref={fileInputRef} onChange={handleImageChange} accept="image/*" className="hidden" />
      </div>
    </div>
  );
}
