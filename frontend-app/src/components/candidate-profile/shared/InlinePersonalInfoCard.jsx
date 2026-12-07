// src/components/candidate-profile/shared/InlinePersonalInfoCard.jsx
import React, { useState, useEffect } from 'react';
import { Phone, Mail, Calendar, MapPin } from 'lucide-react';
import candidateService from '../../../features/candidate/candidateService';
import { tx } from "@/i18n";

const InlinePersonalInfoCard = ({ userId, profile, onSaved, onToast, readOnly = false }) => {
  const [form, setForm] = useState(() => ({ ...profile }));

  // Đồng bộ lại sau mỗi lần cha refetch (kể cả khi SOCIAL_LINKS lưu — vẫn cùng 1 object profile)
  useEffect(() => setForm({ ...profile }), [profile]);

  const handleChange = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const handleBlur = async () => {
    if (!form.fullName?.trim()) {
      onToast?.({ type: 'warning', message: tx("Họ và tên là thông tin bắt buộc.") });
      return;
    }
    try {
      await candidateService.createOrUpdateProfile(userId, { ...form, dob: form.dob || null });
      onSaved?.();
    } catch (error) {
      onToast?.({ type: 'error', message: error.response?.data?.message || tx("Không lưu được, thử lại.") });
    }
  };

  if (readOnly) {
    if (!profile?.fullName) return <p className="text-[17px] text-graphite/55 italic font-body">{tx("Chưa cập nhật thông tin cá nhân")}</p>;
    const chips = [
      profile.phone && { icon: Phone, text: profile.phone },
      profile.emailContact && { icon: Mail, text: profile.emailContact },
      (profile.gender || profile.dob) && { icon: Calendar, text: [profile.gender, profile.dob].filter(Boolean).join(' · ') },
      profile.address && { icon: MapPin, text: profile.address },
    ].filter(Boolean);
    return (
      <div className="space-y-2.5 font-body">
        <div>
          <p className="text-[17px] font-semibold text-graphite font-display">{profile.fullName}</p>
          {profile.headline && <p className="text-[15px] text-graphite/70">{profile.headline}</p>}
        </div>
        {chips.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {chips.map((c, i) => (
              <span key={i} className="inline-flex items-center gap-1 text-[14px] text-graphite/80 bg-ink-light rounded px-1.5 py-0.5">
                <c.icon size={11} /> {c.text}
              </span>
            ))}
          </div>
        )}
        {profile.summary && <p className="text-[15px] text-graphite/70 line-clamp-3">{profile.summary}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-2.5 font-body">
      <input
        value={form.fullName || ''}
        onChange={(e) => handleChange('fullName', e.target.value)}
        onBlur={handleBlur}
        placeholder={tx("Họ và tên")}
        className="w-full bg-transparent border-none outline-none text-[17px] font-semibold text-graphite
          font-display placeholder:text-graphite/30 placeholder:font-normal focus:bg-ink-light rounded px-1 -mx-1"
      />
      <input
        value={form.headline || ''}
        onChange={(e) => handleChange('headline', e.target.value)}
        onBlur={handleBlur}
        placeholder={tx("Chức danh / vị trí mong muốn")}
        className="w-full bg-transparent border-none outline-none text-[15px] text-graphite/80
          placeholder:text-graphite/25 focus:bg-ink-light rounded px-1 -mx-1"
      />

      <div className="grid grid-cols-2 gap-1.5 pt-1">
        <IconField icon={Phone} value={form.phone} onChange={(v) => handleChange('phone', v)} onBlur={handleBlur} placeholder={tx("Số điện thoại")} />
        <IconField icon={Mail} value={form.emailContact} onChange={(v) => handleChange('emailContact', v)} onBlur={handleBlur} placeholder="Email" type="email" />
        <div className="flex items-center gap-1.5">
          <Calendar size={12} className="text-graphite/55 shrink-0" />
          <select
            value={form.gender || 'Nam'}
            onChange={(e) => { handleChange('gender', e.target.value); }}
            onBlur={handleBlur}
            className="bg-transparent border-none outline-none text-[15px] text-graphite/80 focus:bg-ink-light rounded px-0.5"
          >
            <option value="Nam">{tx("Nam")}</option><option value="Nữ">{tx("Nữ")}</option><option value="Khác">{tx("Khác")}</option>
          </select>
          <input
            type="date"
            value={form.dob || ''}
            onChange={(e) => handleChange('dob', e.target.value)}
            onBlur={handleBlur}
            className="bg-transparent border-none outline-none text-[15px] text-graphite/80 focus:bg-ink-light rounded px-0.5 min-w-0"
          />
        </div>
        <IconField icon={MapPin} value={form.address} onChange={(v) => handleChange('address', v)} onBlur={handleBlur} placeholder={tx("Địa chỉ")} />
      </div>

      <textarea
        value={form.summary || ''}
        onChange={(e) => handleChange('summary', e.target.value)}
        onBlur={handleBlur}
        placeholder={tx("Giới thiệu bản thân...")}
        rows={2}
        className="w-full mt-1 bg-transparent border-none outline-none resize-none text-[15px] text-graphite/80
          leading-relaxed placeholder:text-graphite/25 focus:bg-ink-light rounded px-1 -mx-1"
      />
    </div>
  );
};

const IconField = ({ icon: Icon, value, onChange, onBlur, placeholder, type = 'text' }) => (
  <div className="flex items-center gap-1.5 min-w-0">
    <Icon size={12} className="text-graphite/55 shrink-0" />
    <input
      type={type}
      value={value || ''}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onBlur}
      placeholder={placeholder}
      className="w-full min-w-0 bg-transparent border-none outline-none text-[15px] text-graphite/80
        placeholder:text-graphite/25 focus:bg-ink-light rounded px-0.5"
    />
  </div>
);

export default InlinePersonalInfoCard;
