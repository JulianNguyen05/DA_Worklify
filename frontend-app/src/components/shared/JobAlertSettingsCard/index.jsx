import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { BellRing } from 'lucide-react';
import toast from 'react-hot-toast';
import jobAlertService from '@/features/jobAlert/jobAlertService';
import { tx } from '@/i18n';

// Trong khoảng backend cho phép (JobAlertSettings: 50-90); 75 là ngưỡng "Phù hợp cao"
const SCORE_OPTIONS = [
  { value: 50, label: tx("Từ 50 điểm (nhiều tin hơn)") },
  { value: 60, label: tx("Từ 60 điểm") },
  { value: 75, label: tx("Từ 75 điểm (phù hợp cao)") },
  { value: 85, label: tx("Từ 85 điểm (rất sát hồ sơ)") },
];

function CheckRow({ checked, disabled, onChange, title, hint }) {
  return (
    <label className={`flex items-start gap-3 ${disabled ? 'opacity-60' : 'cursor-pointer'}`}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 accent-brand-600"
      />
      <span>
        <span className="block text-sm font-medium text-slate-800">{title}</span>
        <span className="mt-0.5 block text-sm text-slate-500">{hint}</span>
      </span>
    </label>
  );
}

/** Cài đặt báo việc hợp ở trang Cài đặt của ứng viên. Đổi là lưu ngay, lỗi thì trả về lựa chọn cũ. */
export default function JobAlertSettingsCard() {
  const [settings, setSettings] = useState(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const cardRef = useRef(null);
  const { hash } = useLocation();
  const loaded = settings !== null;

  // Mở từ thẻ "Việc mới hợp với bạn": điều hướng trong ứng dụng không tự cuộn tới #job-alerts
  useEffect(() => {
    if (hash === '#job-alerts') cardRef.current?.scrollIntoView({ block: 'center' });
  }, [hash, loaded]);

  useEffect(() => {
    let active = true;
    jobAlertService.getSettings()
      .then((res) => active && setSettings(res.data))
      .catch(() => active && setFailed(true));
    return () => { active = false; };
  }, []);

  const change = async (patch) => {
    const previous = settings;
    setSettings({ ...previous, ...patch });
    setSaving(true);
    try {
      const res = await jobAlertService.updateSettings({ ...previous, ...patch });
      setSettings(res.data);
      toast.success(tx("Đã lưu cài đặt báo việc"));
    } catch (err) {
      setSettings(previous);
      toast.error(err.response?.data?.message || tx("Chưa lưu được, vui lòng thử lại."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div ref={cardRef} id="job-alerts" className="card scroll-mt-24 space-y-4 p-6">
      <div>
        <h3 className="flex items-center gap-2 text-lg font-semibold text-slate-800">
          <BellRing className="h-5 w-5 text-brand-600" />
          {tx("Báo việc hợp")}
        </h3>
        <p className="mt-1 text-sm text-slate-600">
          {tx("Khi có tin mới, AI chấm điểm với hồ sơ online của bạn và báo nếu đủ điểm.")}
        </p>
      </div>
      {failed && <p className="text-sm text-rose-700">{tx("Không tải được cài đặt. Vui lòng tải lại trang.")}</p>}
      {!failed && !settings && <p className="text-sm text-slate-500">{tx("Đang tải...")}</p>}
      {settings && (
        <>
          <CheckRow
            checked={settings.enabled}
            disabled={saving}
            onChange={(enabled) => change({ enabled })}
            title={tx("Báo khi có việc hợp")}
            hint={tx("Hiện ở chuông thông báo và trang tổng quan.")}
          />
          <CheckRow
            checked={settings.enabled && settings.emailEnabled}
            disabled={saving || !settings.enabled}
            onChange={(emailEnabled) => change({ emailEnabled })}
            title={tx("Gửi thêm email")}
            hint={tx("Gộp các tin mới, tối đa một email mỗi ngày.")}
          />
          <div>
            <label htmlFor="job-alert-score" className="field-label">{tx("Chỉ báo tin có điểm phù hợp")}</label>
            <select
              id="job-alert-score"
              value={settings.minScore}
              disabled={saving || !settings.enabled}
              onChange={(e) => change({ minScore: Number(e.target.value) })}
              className="field-input"
            >
              {/* Giá trị lưu qua API ngoài danh sách vẫn hiện đúng */}
              {!SCORE_OPTIONS.some((o) => o.value === settings.minScore) && (
                <option value={settings.minScore}>{tx("Từ {{n}} điểm", { n: settings.minScore })}</option>
              )}
              {SCORE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
        </>
      )}
    </div>
  );
}
