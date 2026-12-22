import React, { useEffect, useState } from 'react';
import { AlertTriangle, HelpCircle } from 'lucide-react';
import Modal from '../Modal';
import Button from '../Button';
import { tx } from '@/i18n';

/**
 * Hộp xác nhận dùng chung thay cho window.confirm (giao diện, dịch, chế độ tối đồng bộ với app).
 * Dùng: `if (!(await confirmDialog({ title, message, confirmText, danger: true }))) return;`
 * Promise trả true khi bấm xác nhận, false khi huỷ / Esc / mở hộp thoại khác chồng lên.
 * ConfirmDialogHost được gắn một lần ở RootShell.
 */
let current = null;
const listeners = new Set();

const emit = () => listeners.forEach((listener) => listener(current));

export function confirmDialog(options) {
  const opts = typeof options === 'string' ? { message: options } : options || {};
  return new Promise((resolve) => {
    current?.resolve(false); // hộp thoại cũ chưa trả lời coi như huỷ
    current = {
      title: opts.title || tx('Xác nhận'),
      message: opts.message || '',
      confirmText: opts.confirmText || tx('Đồng ý'),
      cancelText: opts.cancelText || tx('Huỷ'),
      danger: !!opts.danger,
      resolve,
    };
    emit();
  });
}

function answer(value) {
  if (!current) return;
  const { resolve } = current;
  current = null;
  emit();
  resolve(value);
}

export function ConfirmDialogHost() {
  const [request, setRequest] = useState(current);

  useEffect(() => {
    listeners.add(setRequest);
    return () => listeners.delete(setRequest);
  }, []);

  const Icon = request?.danger ? AlertTriangle : HelpCircle;

  return (
    <Modal
      isOpen={!!request}
      onClose={() => answer(false)}
      title={request?.title}
      size="sm"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => answer(false)}>{request?.cancelText}</Button>
          <Button variant={request?.danger ? 'danger' : 'primary'} onClick={() => answer(true)} autoFocus>
            {request?.confirmText}
          </Button>
        </div>
      }
    >
      <div className="flex items-start gap-3 px-5 py-4">
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${request?.danger ? 'bg-rose-50 text-rose-600' : 'bg-brand-50 text-brand-600'}`}>
          <Icon className="h-[18px] w-[18px]" />
        </span>
        <p className="whitespace-pre-line pt-1.5 text-sm text-slate-600">{request?.message}</p>
      </div>
    </Modal>
  );
}
