import React, { useRef, useState } from 'react';
import { ClipboardPaste, FileUp, Loader2 } from 'lucide-react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import Tabs from '../common/Tabs';
import Toast from '../common/Toast';
import { inputClass } from '../candidate-profile/shared/formControls';
import employerService from '@/features/employer/employerService';
import { cn } from '@/utils/cn';
import { tx } from '@/i18n';

const MAX_TEXT = 20000; // khớp JdImportService.MAX_TEXT_LENGTH ở backend
const MIN_TEXT = 40;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ACCEPT = '.docx,.pdf,.png,.jpg,.jpeg,.webp';

const TABS = [
  { value: 'text', label: tx('Dán nội dung'), icon: ClipboardPaste },
  { value: 'file', label: tx('Tải file'), icon: FileUp },
];

/** Nhập JD có sẵn: dán chữ hoặc tải file, đọc xong gọi onParsed(dữ liệu) để form điền sẵn. */
export default function JdImportModal({ isOpen, onClose, onParsed }) {
  const [tab, setTab] = useState('text');
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const fileInput = useRef(null);

  const chooseFile = (chosen) => {
    setDragging(false);
    if (!chosen) return;
    const tooBig = chosen.size > MAX_FILE_BYTES;
    setError(tooBig ? tx('File tối đa 10MB.') : '');
    setFile(tooBig ? null : chosen);
  };

  const submit = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await employerService.importJd(tab === 'text' ? { text } : { file });
      setText('');
      setFile(null);
      onParsed(res.data);
    } catch (err) {
      setError(err.response?.data?.message || tx('Không đọc được JD lúc này, vui lòng thử lại.'));
    } finally {
      setLoading(false);
    }
  };

  const ready = tab === 'text' ? text.trim().length >= MIN_TEXT : Boolean(file);

  return (
    <Modal
      isOpen={isOpen}
      onClose={loading ? undefined : onClose}
      size="lg"
      title={tx('Nhập từ JD có sẵn')}
      description={tx('Hệ thống đọc nội dung và điền sẵn form. Tin chưa được đăng cho tới khi bạn xem lại và gửi duyệt.')}
      footer={(
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>{tx('Hủy')}</Button>
          <Button onClick={submit} disabled={!ready || loading}>
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {loading ? tx('Đang đọc JD...') : tx('Điền vào form')}
          </Button>
        </>
      )}
    >
      <div className="space-y-4 p-5">
        <Tabs variant="pills" items={TABS} value={tab} onChange={(v) => { if (!loading) { setTab(v); setError(''); } }} />
        {tab === 'text' ? (
          <div>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={MAX_TEXT}
              rows={12}
              disabled={loading}
              aria-label={tx('Nội dung JD')}
              placeholder={tx('Dán toàn bộ nội dung JD vào đây, ví dụ chép từ email, Facebook hoặc trang tuyển dụng khác...')}
              className={cn(inputClass, 'resize-y leading-relaxed')}
            />
            <p className="mt-1 text-right text-xs tabular-nums text-slate-500">{text.length}/{MAX_TEXT}</p>
          </div>
        ) : (
          <>
            <button
              type="button"
              disabled={loading}
              onClick={() => fileInput.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => { e.preventDefault(); if (!loading) chooseFile(e.dataTransfer.files?.[0]); }}
              className={cn(
                'flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-10 text-center transition-colors',
                dragging ? 'border-brand-500 bg-brand-50' : 'border-slate-300 hover:border-brand-400 hover:bg-slate-50',
              )}
            >
              <FileUp className="h-7 w-7 text-brand-600" />
              <span className="max-w-full break-words text-sm font-medium text-slate-800">
                {file ? file.name : tx('Bấm để chọn file hoặc kéo thả vào đây')}
              </span>
              <span className="text-xs text-slate-500">
                {file ? tx('Bấm để chọn file khác') : tx('Word (.docx), PDF hoặc ảnh chụp, tối đa 10MB')}
              </span>
            </button>
            <input ref={fileInput} type="file" accept={ACCEPT} className="hidden" aria-label={tx('Chọn file JD')}
              onChange={(e) => { chooseFile(e.target.files?.[0]); e.target.value = ''; }} />
          </>
        )}
        {loading && (
          <p className="text-xs text-slate-500">{tx('Thường mất vài giây. JD không chia mục rõ ràng cần AI đọc thêm nên có thể lâu hơn.')}</p>
        )}
        {error && <Toast type="error" message={error} />}
      </div>
    </Modal>
  );
}
