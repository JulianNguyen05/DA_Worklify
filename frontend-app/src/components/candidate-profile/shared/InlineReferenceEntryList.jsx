// src/components/candidate-profile/shared/InlineReferenceEntryList.jsx
import React, { useState, useEffect } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import candidateService from '../../../features/candidate/candidateService';
import ReferenceValueAutocomplete from './ReferenceValueAutocomplete';
import { inputClass } from './formControls';
import { cn } from '@/utils/cn';
import { tx } from "@/i18n";
import { confirmDialog } from '@/components/common/ConfirmDialog';

let tempIdCounter = 0;
const nextTempId = () => `temp-${Date.now()}-${tempIdCounter++}`;

const LEVEL_OPTIONS = ["Cơ bản", "Trung bình", "Thành thạo", "Chuyên gia"];
const PROFICIENCY_OPTIONS = ["Cơ bản", "Trung cấp", "Thành thạo", "Bản ngữ"];

// Khác nhau giữa 2 loại: Skill gửi TÊN (chưa có trong danh mục thì BE thêm ngay, admin hậu kiểm),
// Language bắt buộc gửi ID có sẵn trong danh mục (chưa có thì gửi đề xuất cho admin duyệt).
const CONFIG = {
  SKILL: {
    label: tx("kỹ năng"),
    refType: 'SKILL',
    allowCreate: true,
    nameField: 'skillName',
    extraField: { name: 'level', label: tx("Trình độ"), options: LEVEL_OPTIONS, default: "Trung bình" },
    buildPayload: (selected, extraValue) => ({ skillName: selected.name, level: extraValue, description: '' }),
    service: { create: 'createSkill', update: 'updateSkill', remove: 'removeSkill' },
  },
  LANGUAGE: {
    label: tx("ngôn ngữ"),
    refType: 'LANGUAGE',
    nameField: 'languageName',
    refIdField: 'languageId', // khác Skill: id dòng != id trong danh mục
    extraField: { name: 'proficiency', label: tx("Mức độ"), options: PROFICIENCY_OPTIONS, default: "Trung cấp" },
    buildPayload: (selected, extraValue) => ({ languageId: selected.id, proficiency: extraValue }),
    service: { create: 'createLanguage', update: 'updateLanguage', remove: 'deleteLanguage' },
  },
};

/**
 * @param {'SKILL'|'LANGUAGE'} blockType
 * @param {number}   userId
 * @param {Array}    items
 * @param {Function} onSaved
 * @param {Function} onToast
 */
const InlineReferenceEntryList = ({ blockType, userId, items, onSaved, onToast }) => {
  const config = CONFIG[blockType];
  const [localItems, setLocalItems] = useState(() => (items || []).map((it) => ({ ...it })));

  useEffect(() => {
    setLocalItems((items || []).map((it) => ({ ...it })));
  }, [items]);

  if (!config) return null;

  const isDraft = (item) => String(item.id).startsWith('temp-');
  const selectedOf = (item) => (item[config.nameField]
    ? { id: item[config.refIdField] || item.id, name: item[config.nameField] }
    : null);

  const notifyNewValue = (name) => onToast?.({
    type: 'info',
    message: tx("Đã thêm \"{{v0}}\" vào danh mục kỹ năng. Admin sẽ kiểm tra lại tên này.", { v0: name }),
  });

  const persist = async (index, selected, extraValue) => {
    const item = localItems[index];
    const payload = config.buildPayload(selected, extraValue);

    try {
      if (isDraft(item)) {
        const res = await candidateService[config.service.create](userId, payload);
        const saved = res?.data;
        if (saved) setLocalItems((prev) => prev.map((it, i) => (i === index ? saved : it)));
        onSaved?.();
        if (config.allowCreate && selected.id == null) notifyNewValue(selected.name);
      } else {
        await candidateService[config.service.update](userId, item.id, payload);
        setLocalItems((prev) => prev.map((it, i) => (i === index
          ? { ...it, [config.nameField]: selected.name, [config.extraField.name]: extraValue }
          : it)));
        onSaved?.();
        if (config.allowCreate && selected.id == null) notifyNewValue(selected.name);
      }
    } catch (error) {
      onToast?.({
        type: 'error',
        message: error.response?.data?.message || tx("Không lưu được, thử lại."),
      });
    }
  };

  const handleSelect = (index, refValue) => {
    if (!refValue) return; // ReferenceValueAutocomplete gọi onSelect(null) khi người dùng gõ lại — bỏ qua, chưa lưu
    const extraValue = localItems[index]?.[config.extraField.name] || config.extraField.default;
    persist(index, refValue, extraValue);
  };

  const handleExtraChange = (index, value) => {
    setLocalItems((prev) => prev.map((it, i) => (i === index ? { ...it, [config.extraField.name]: value } : it)));
    const item = localItems[index];
    const selected = selectedOf(item);
    if (selected) persist(index, selected, value); // chỉ lưu khi dòng đã có tên hợp lệ
  };

  const handleAdd = () => {
    setLocalItems((prev) => [...prev, { id: nextTempId(), [config.extraField.name]: config.extraField.default }]);
  };

  const handleDelete = async (index) => {
    const item = localItems[index];
    if (isDraft(item)) {
      setLocalItems((prev) => prev.filter((_, i) => i !== index));
      return;
    }
    if (!(await confirmDialog({ title: tx("Xóa mục"), message: tx("Xóa \"{{v0}}\"?", { v0: item[config.nameField] }), confirmText: tx("Xóa"), danger: true }))) return;
    try {
      await candidateService[config.service.remove](userId, item.id);
      setLocalItems((prev) => prev.filter((_, i) => i !== index));
      onToast?.({ type: 'success', message: tx("Đã xóa.") });
      onSaved?.();
    } catch (error) {
      onToast?.({ type: 'error', message: tx("Xóa thất bại.") });
    }
  };

  return (
    <div className="space-y-2">
      {localItems.length === 0 && <p className="text-sm text-slate-400">{tx("Chưa có mục nào.")}</p>}
      {localItems.map((item, index) => (
        <div key={item.id} className="flex items-center gap-1.5">
          <div className="flex-1 min-w-0">
            <ReferenceValueAutocomplete
              type={config.refType}
              userId={userId}
              value={selectedOf(item)}
              onSelect={(refValue) => handleSelect(index, refValue)}
              onToast={onToast}
              placeholder={tx("Chọn {{v0}}...", { v0: config.label })}
              allowCreate={!!config.allowCreate}
            />
          </div>
          <select
            value={item[config.extraField.name] || config.extraField.default}
            onChange={(e) => handleExtraChange(index, e.target.value)}
            aria-label={config.extraField.label}
            className={cn(inputClass, "w-[116px] shrink-0 pl-2 pr-1")}
          >
            {config.extraField.options.map((opt) => <option key={opt} value={opt}>{tx(opt)}</option>)}
          </select>
          <button
            type="button"
            onClick={() => handleDelete(index)}
            className="shrink-0 rounded-md p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
            title={tx("Xóa")}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ))}

      <button
        type="button"
        onClick={handleAdd}
        className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 px-3 py-2 text-sm font-medium text-brand-700 transition-colors hover:border-brand-400 hover:bg-brand-50"
      >
        <Plus className="h-4 w-4" /> {tx("Thêm")} {config.label}
      </button>
    </div>
  );
};

export default InlineReferenceEntryList;
