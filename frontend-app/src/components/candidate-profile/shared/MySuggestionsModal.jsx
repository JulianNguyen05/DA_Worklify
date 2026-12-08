import React, { useEffect, useState } from 'react';
import Modal from '../../common/Modal';
import Badge from '../../common/Badge';
import candidateService from '../../../features/candidate/candidateService';
import { tx, locale } from '@/i18n';

const STATUS_BADGE = { PENDING: 'warning', APPROVED: 'success', REJECTED: 'danger' };
const STATUS_LABEL = { PENDING: tx("Chờ duyệt"), APPROVED: tx("Đã duyệt"), REJECTED: tx("Đã từ chối") };
const REQUEST_LABEL = { CREATE: tx("Thêm mới"), EDIT: tx("Sửa"), DELETE: tx("Xóa") };
const TYPE_LABEL = { SKILL: tx("Kỹ năng"), LANGUAGE: tx("Ngôn ngữ") };

/** Danh sách đề xuất Kỹ năng/Ngôn ngữ ứng viên đã gửi, kèm trạng thái và ghi chú của admin. */
export default function MySuggestionsModal({ isOpen, onClose, userId }) {
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!isOpen || !userId) return;
    setIsLoading(true);
    setError(null);
    candidateService.getMySuggestions(userId)
      .then((res) => setItems(res?.data || []))
      .catch(() => setError(tx("Không tải được danh sách đề xuất.")))
      .finally(() => setIsLoading(false));
  }, [isOpen, userId]);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={tx("Đề xuất của tôi")} closeOnBackdrop>
      <div className="w-[min(560px,90vw)] max-h-[65vh] overflow-y-auto font-body">
        <p className="text-sm text-slate-500 mb-4">
          {tx("Kỹ năng hoặc ngôn ngữ chưa có trong danh mục mà bạn đã đề xuất. Khi được duyệt, chúng sẽ tự được thêm vào hồ sơ của bạn; kết quả cũng được gửi qua email.")}
        </p>
        {isLoading ? (
          <p className="py-8 text-center text-sm text-slate-400">{tx("Đang tải...")}</p>
        ) : error ? (
          <p className="py-8 text-center text-sm text-rose-600">{error}</p>
        ) : items.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">
            {tx("Bạn chưa gửi đề xuất nào. Khi tìm kỹ năng/ngôn ngữ không có trong danh sách, hãy bấm \"Gửi đề xuất thêm\".")}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 border border-slate-100 rounded-xl">
            {items.map((s) => (
              <li key={s.id} className="p-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium text-slate-800">{s.name}</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {TYPE_LABEL[s.type] || s.type} · {REQUEST_LABEL[s.requestType] || s.requestType}
                    {s.createdAt && ` · ${new Date(s.createdAt).toLocaleDateString(locale)}`}
                    {s.requestedLevel && ` · ${tx(s.requestedLevel)}`}
                  </p>
                  {s.reviewNote && (
                    <p className={`text-xs mt-1 whitespace-pre-wrap ${s.status === 'REJECTED' ? 'text-rose-600' : 'text-slate-500'}`}>
                      {tx("Ghi chú của admin: {{note}}", { note: s.reviewNote })}
                    </p>
                  )}
                </div>
                <Badge variant={STATUS_BADGE[s.status]}>{STATUS_LABEL[s.status] || s.status}</Badge>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}
