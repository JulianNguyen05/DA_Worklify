// src/components/candidate-profile/shared/InlinePersonalInfoCard.jsx
// Form thông tin cá nhân + giới thiệu trong ProfileEditor, tự lưu khi rời ô.
import React, { useState, useEffect } from 'react';
import candidateService from '../../../features/candidate/candidateService';
import { Field, FieldGrid, inputClass } from './formControls';
import { tx } from "@/i18n";

const InlinePersonalInfoCard = ({ userId, profile, onSaved, onToast }) => {
  const [form, setForm] = useState(() => ({ ...profile }));

  // Đồng bộ lại sau mỗi lần cha tải lại (kể cả khi phần liên kết lưu — cùng 1 object profile)
  useEffect(() => setForm({ ...profile }), [profile]);

  const handleChange = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const save = async (next = form) => {
    if (!next.fullName?.trim()) {
      onToast?.({ type: 'warning', message: tx("Họ và tên là thông tin bắt buộc.") });
      return;
    }
    try {
      await candidateService.createOrUpdateProfile(userId, { ...next, dob: next.dob || null });
      onSaved?.();
    } catch (error) {
      onToast?.({ type: 'error', message: error.response?.data?.message || tx("Không lưu được, thử lại.") });
    }
  };

  const bind = (field) => ({
    value: form[field] || '',
    onChange: (e) => handleChange(field, e.target.value),
    onBlur: () => save(),
    className: inputClass,
  });

  return (
    <FieldGrid>
      <Field label={tx("Họ và tên")} required>
        <input {...bind('fullName')} placeholder={tx("Họ và tên")} />
      </Field>
      <Field label={tx("Chức danh")}>
        <input {...bind('headline')} placeholder={tx("Chức danh / vị trí mong muốn")} />
      </Field>
      <Field label={tx("Số điện thoại")}>
        <input {...bind('phone')} type="tel" placeholder="0901 234 567" />
      </Field>
      <Field label="Email">
        <input {...bind('emailContact')} type="email" placeholder="email@example.com" />
      </Field>
      <Field label={tx("Giới tính")}>
        <select
          value={form.gender || 'Nam'}
          onChange={(e) => { const next = { ...form, gender: e.target.value }; setForm(next); save(next); }}
          className={inputClass}
        >
          <option value="Nam">{tx("Nam")}</option>
          <option value="Nữ">{tx("Nữ")}</option>
          <option value="Khác">{tx("Khác")}</option>
        </select>
      </Field>
      <Field label={tx("Ngày sinh")}>
        <input {...bind('dob')} type="date" />
      </Field>
      <Field label={tx("Địa chỉ")} span>
        <input {...bind('address')} placeholder={tx("Quận/huyện, tỉnh/thành phố")} />
      </Field>
      <Field label={tx("Giới thiệu")} span hint={tx("2–4 câu về kinh nghiệm, thế mạnh và mục tiêu nghề nghiệp.")}>
        <textarea {...bind('summary')} rows={4} placeholder={tx("Giới thiệu bản thân...")} className={`${inputClass} resize-y leading-relaxed`} />
      </Field>
    </FieldGrid>
  );
};

export default InlinePersonalInfoCard;
