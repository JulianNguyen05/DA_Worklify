import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '@/utils/cn';
import { prefersReducedMotion } from '@/utils/motion';
import { tx } from "@/i18n";

const CLOSE_MS = 150;

const SIZES = {
  auto: 'sm:w-auto sm:min-w-[440px] max-w-[95vw]',
  sm: 'sm:max-w-md',
  md: 'sm:max-w-lg',
  lg: 'sm:max-w-2xl',
  xl: 'sm:max-w-4xl',
  full: 'sm:max-w-[95vw]',
};

/**
 * Hộp thoại. API cũ giữ nguyên: isOpen, onClose, title, children (body không padding,
 * trang tự thêm padding). Thêm: description, footer, size, closeOnBackdrop.
 * Esc để đóng; khoá cuộn trang khi mở.
 */
export default function Modal({ isOpen, onClose, closeOnBackdrop = false, ...content }) {
  // Lúc đóng, trang thường xoá luôn dữ liệu của hộp thoại: giữ nội dung lần cuối để mờ dần thay vì chớp trống
  const shown = useRef(content);
  if (isOpen) shown.current = content;
  const [closing, setClosing] = useState(false);
  const [wasOpen, setWasOpen] = useState(isOpen);
  if (wasOpen !== isOpen) {
    setWasOpen(isOpen);
    setClosing(!isOpen && !prefersReducedMotion());
  }
  useEffect(() => {
    if (!closing) return undefined;
    const timer = setTimeout(() => setClosing(false), CLOSE_MS);
    return () => clearTimeout(timer);
  }, [closing]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen && !closing) return null;
  const { title, description, children, footer, size = 'auto', className } = shown.current;

  return createPortal(
    <div
      inert={closing ? '' : undefined}
      className={cn(
        'fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/50 dark:bg-black/60 p-0 backdrop-blur-[2px] sm:items-center sm:p-4',
        closing ? 'pointer-events-none opacity-0 transition-opacity duration-150' : 'animate-fade-in',
      )}
      onMouseDown={(e) => {
        if (closeOnBackdrop && e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        role={closing ? undefined : 'dialog'}
        aria-modal="true"
        className={cn(
          'flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl bg-surface shadow-pop sm:max-h-[90vh] sm:rounded-xl',
          closing ? 'translate-y-2 scale-[0.98] transition-transform duration-150' : 'animate-pop-in',
          SIZES[size] || SIZES.auto,
          className,
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-slate-900">{title}</h3>
            {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="-mr-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            title={tx("Đóng")}
            aria-label={tx("Đóng")}
          >
            <X className="h-[18px] w-[18px]" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">{children}</div>

        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-3">{footer}</div>
        )}
      </div>
    </div>,
    document.body,
  );
}
