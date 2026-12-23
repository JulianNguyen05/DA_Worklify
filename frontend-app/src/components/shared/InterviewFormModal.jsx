import React, { useState } from 'react';
import Modal from '@/components/common/Modal';
import Button from '@/components/common/Button';
import interviewService from '@/features/interview/interviewService';
import { INTERVIEW_MODES } from './InterviewCard';
import { tx } from '@/i18n';

const DURATIONS = [15, 30, 45, 60, 90, 120, 180];

/** "2026-12-25T09:00" theo giờ Việt Nam, đúng định dạng của <input type="datetime-local"> và của backend. */
export const toVnInput = (date) => new Date(date.getTime() + 7 * 3600000).toISOString().slice(0, 16);

const defaultTime = () => `${toVnInput(new Date(Date.now() + 2 * 86400000)).slice(0, 10)}T09:00`;

/** Nhà tuyển dụng đặt hoặc sửa lịch phỏng vấn. Chỉ gắn vào trang khi mở để form luôn lấy dữ liệu mới. */
export default function InterviewFormModal({ companyId, application, onClose, onSaved }) {
  const current = application.interview;
  const [form, setForm] = useState({
    scheduledAt: current ? current.scheduledAt.slice(0, 16) : defaultTime(),
    durationMinutes: current?.durationMinutes ?? 60,
    mode: current?.mode ?? 'ONLINE',
    location: current?.location ?? '',
    note: current?.note ?? '',
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const durations = DURATIONS.includes(Number(form.durationMinutes)) ? DURATIONS : [...DURATIONS, Number(form.durationMinutes)];

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      const res = await interviewService.schedule(companyId, application.id, {
        ...form,
        durationMinutes: Number(form.durationMinutes),
        location: form.mode === 'PHONE' ? null : form.location.trim() || null,
        note: form.note.trim() || null,
      });
      onSaved(res.data);
    } catch (err) {
      setError(err.response?.data?.message || tx("Không gửi được lịch phỏng vấn, vui lòng thử lại."));
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      size="md"
      title={current ? tx("Đổi lịch phỏng vấn") : tx("Mời phỏng vấn")}
      description={tx("Ứng viên nhận thông báo và email, sau đó xác nhận hoặc xin đổi lịch.")}
      footer={(
        <>
          <Button type="button" variant="outline" onClick={onClose}>{tx("Huỷ")}</Button>
          <Button type="submit" form="interview-form" isLoading={saving}>{tx("Gửi lịch phỏng vấn")}</Button>
        </>
      )}
    >
      <form id="interview-form" onSubmit={submit} className="space-y-4 p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="iv-time" className="mb-1 block text-sm font-medium text-slate-700">{tx("Ngày giờ (giờ Việt Nam)")}</label>
            <input id="iv-time" type="datetime-local" required className="field-input" value={form.scheduledAt}
              min={toVnInput(new Date())} max={toVnInput(new Date(Date.now() + 180 * 86400000))} onChange={set('scheduledAt')} />
          </div>
          <div>
            <label htmlFor="iv-duration" className="mb-1 block text-sm font-medium text-slate-700">{tx("Thời lượng")}</label>
            <select id="iv-duration" className="field-input" value={form.durationMinutes} onChange={set('durationMinutes')}>
              {durations.map((d) => <option key={d} value={d}>{tx("{{n}} phút", { n: d })}</option>)}
            </select>
          </div>
        </div>

        <fieldset>
          <legend className="mb-1 text-sm font-medium text-slate-700">{tx("Hình thức phỏng vấn")}</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {Object.entries(INTERVIEW_MODES).map(([value, { label, icon: Icon }]) => (
              <label key={value} className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50 has-[:checked]:text-brand-700 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-200">
                <input type="radio" name="iv-mode" value={value} className="sr-only" checked={form.mode === value}
                  onChange={() => setForm((f) => ({ ...f, mode: value, location: '' }))} />
                <Icon className="h-4 w-4" /> {label}
              </label>
            ))}
          </div>
        </fieldset>

        {form.mode === 'ONLINE' && (
          <div>
            <label htmlFor="iv-location" className="mb-1 block text-sm font-medium text-slate-700">{tx("Link họp (có thể bổ sung sau)")}</label>
            <input id="iv-location" type="url" maxLength={500} className="field-input" placeholder="https://meet.google.com/..."
              value={form.location} onChange={set('location')} />
          </div>
        )}
        {form.mode === 'ONSITE' && (
          <div>
            <label htmlFor="iv-location" className="mb-1 block text-sm font-medium text-slate-700">{tx("Địa chỉ phỏng vấn")}</label>
            <input id="iv-location" type="text" required maxLength={500} className="field-input" value={form.location} onChange={set('location')} />
          </div>
        )}
        {form.mode === 'PHONE' && (
          <p className="text-sm text-slate-500">
            {tx("Số điện thoại trong hồ sơ ứng viên: {{phone}}", { phone: application.candidatePhone || tx("chưa có") })}
          </p>
        )}

        <div>
          <label htmlFor="iv-note" className="mb-1 block text-sm font-medium text-slate-700">{tx("Lời nhắn (không bắt buộc)")}</label>
          <textarea id="iv-note" rows={3} maxLength={1000} className="field-input h-auto py-2" value={form.note} onChange={set('note')}
            placeholder={tx("VD: người phỏng vấn, giấy tờ cần mang, nội dung cần chuẩn bị...")} />
        </div>
        {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
      </form>
    </Modal>
  );
}
