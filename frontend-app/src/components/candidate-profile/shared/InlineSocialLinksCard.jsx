// src/components/candidate-profile/shared/InlineSocialLinksCard.jsx
// Form liên kết (website, LinkedIn, GitHub) trong ProfileEditor, tự lưu khi rời ô.
import React, { useState, useEffect } from 'react';
import { Globe, Link2, Code2 } from 'lucide-react';
import candidateService from '../../../features/candidate/candidateService';
import { Field, FieldGrid, inputClass } from './formControls';
import { cn } from '@/utils/cn';
import { tx } from "@/i18n";

const FIELDS = [
  { name: 'linkedinUrl', icon: Link2, label: 'LinkedIn', placeholder: 'linkedin.com/in/...' },
  { name: 'githubUrl', icon: Code2, label: 'GitHub', placeholder: 'github.com/...' },
  { name: 'websiteUrl', icon: Globe, label: 'Website / Portfolio', placeholder: 'ten-ban.dev' },
];

const InlineSocialLinksCard = ({ userId, profile, onSaved, onToast }) => {
  const [form, setForm] = useState(() => ({ ...profile }));

  useEffect(() => setForm({ ...profile }), [profile]);

  const handleChange = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const handleBlur = async () => {
    if (!form.fullName?.trim()) {
      onToast?.({ type: 'warning', message: tx("Vui lòng cập nhật Thông tin cá nhân (họ và tên) trước khi thêm liên kết.") });
      return;
    }
    try {
      await candidateService.createOrUpdateProfile(userId, { ...form, dob: form.dob || null });
      onSaved?.();
    } catch (error) {
      onToast?.({ type: 'error', message: error.response?.data?.message || tx("Không lưu được, thử lại.") });
    }
  };

  return (
    <FieldGrid>
      {FIELDS.map(({ name, icon: Icon, label, placeholder }) => (
        <Field key={name} label={label} span={name === 'websiteUrl'}>
          <span className="relative block">
            <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={form[name] || ''}
              onChange={(e) => handleChange(name, e.target.value)}
              onBlur={handleBlur}
              placeholder={placeholder}
              className={cn(inputClass, "pl-9")}
            />
          </span>
        </Field>
      ))}
    </FieldGrid>
  );
};

export default InlineSocialLinksCard;
