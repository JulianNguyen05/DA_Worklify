// src/components/candidate-profile/shared/InlineEntryList.jsx
import React, { useState, useEffect, useRef } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import candidateService from '../../../features/candidate/candidateService';
import { BLOCK_FORM_CONFIGS } from './blockFormConfig';
import { Field, FieldGrid, inputClass } from './formControls';
import { tx } from "@/i18n";
import { confirmDialog } from '@/components/common/ConfirmDialog';

let tempIdCounter = 0;
const nextTempId = () => `temp-${Date.now()}-${tempIdCounter++}`;

/**
 * Nhập trực tiếp danh sách item của 1 mục (kinh nghiệm, học vấn, dự án...) trong ProfileEditor.
 * Tự lưu khi rời ô (blur): item mới (id tạm "temp-...") được POST khi các ô bắt buộc đã có
 * giá trị; item đã có id thật được PUT ở mỗi lần rời ô hoặc đổi checkbox.
 *
 * @param {string}   blockType   - 1 trong các key của BLOCK_FORM_CONFIGS
 * @param {number}   userId
 * @param {Array}    items       - danh sách item hiện tại (từ profileData)
 * @param {Function} onSaved     - () => void, gọi sau mỗi create/update/delete để cha tải lại
 * @param {Function} onToast     - ({ type, message }) => void
 */
const InlineEntryList = ({ blockType, userId, items, onSaved, onToast }) => {
  const config = BLOCK_FORM_CONFIGS[blockType];
  const [localItems, setLocalItems] = useState(() => (items || []).map((it) => ({ ...it })));
  const focusNewRef = useRef(null);

  // Đồng bộ lại khi cha tải lại xong (id thật đã có, dữ liệu chuẩn từ server); giữ các dòng nháp chưa lưu
  useEffect(() => {
    setLocalItems((prev) => [
      ...(items || []).map((it) => ({ ...it })),
      ...prev.filter((it) => String(it.id).startsWith('temp-')),
    ]);
  }, [items]);

  useEffect(() => {
    if (focusNewRef.current) {
      focusNewRef.current.focus();
      focusNewRef.current = null;
    }
  });

  if (!config) return null;

  const checkboxField = config.fields.find((f) => f.type === 'checkbox');
  const dateFields = config.fields.filter((f) => f.type === 'date');
  const textareaFields = config.fields.filter((f) => f.type === 'textarea');
  const mainFields = config.fields.filter((f) => !['date', 'textarea', 'checkbox'].includes(f.type));
  const isDraft = (item) => String(item.id).startsWith('temp-');

  const buildPayload = (item) => {
    const payload = {};
    config.fields.forEach((f) => {
      let v = item[f.name];
      if ((f.type === 'date' || f.type === 'number') && v === '') v = null;
      payload[f.name] = v ?? (f.type === 'checkbox' ? false : '');
    });
    return payload;
  };

  const updateLocalField = (index, name, value) => {
    setLocalItems((prev) => prev.map((it, i) => (i === index ? { ...it, [name]: value } : it)));
  };

  /** Lưu đúng `item` truyền vào (không đọc lại state) để checkbox lưu giá trị mới, không phải giá trị cũ. */
  const saveItem = async (index, item) => {
    if (!item) return;
    if (isDraft(item)) {
      // Chỉ tạo mới khi các ô bắt buộc đã có nội dung, tránh POST dòng rỗng.
      const requiredOk = config.fields.filter((f) => f.required).every((f) => String(item[f.name] || '').trim());
      if (!requiredOk) return;
    }
    try {
      if (isDraft(item)) {
        const res = await candidateService[`create${config.service}`](userId, buildPayload(item));
        const newId = res?.data?.id;
        if (newId) setLocalItems((prev) => prev.map((it) => (it.id === item.id ? { ...it, id: newId } : it)));
      } else {
        await candidateService[`update${config.service}`](userId, item.id, buildPayload(item));
      }
      onSaved?.();
    } catch (error) {
      onToast?.({ type: 'error', message: error.response?.data?.message || tx("Không lưu được, thử lại.") });
    }
  };

  const handleCheckbox = (index, checked) => {
    const current = localItems[index];
    const next = { ...current, [checkboxField.name]: checked, ...(checked ? { endDate: '' } : {}) };
    setLocalItems((prev) => prev.map((it, i) => (i === index ? next : it)));
    saveItem(index, next);
  };

  const handleAdd = () => {
    setLocalItems((prev) => [...prev, { ...config.emptyItem, id: nextTempId() }]);
    focusNewRef.current = 'pending';
  };

  const handleDelete = async (index) => {
    const item = localItems[index];
    if (isDraft(item)) {
      setLocalItems((prev) => prev.filter((_, i) => i !== index));
      return;
    }
    if (!(await confirmDialog({ title: tx("Xóa mục"), message: tx("Xóa mục \"{{v0}}\"?", { v0: item[config.titleField] || tx("này") }), confirmText: tx("Xóa"), danger: true }))) return;
    try {
      await candidateService[`delete${config.service}`](userId, item.id);
      setLocalItems((prev) => prev.filter((_, i) => i !== index));
      onToast?.({ type: 'success', message: tx("Đã xóa.") });
      onSaved?.();
    } catch (error) {
      onToast?.({ type: 'error', message: tx("Xóa thất bại.") });
    }
  };

  const renderControl = (f, item, index, isLastNew) => {
    const common = {
      value: item[f.name] ?? '',
      onChange: (e) => updateLocalField(index, f.name, e.target.value),
      onBlur: () => saveItem(index, localItems[index]),
    };
    if (f.type === 'select') {
      return (
        <select {...common} className={inputClass}>
          {f.options.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
        </select>
      );
    }
    if (f.type === 'textarea') {
      return <textarea {...common} rows={4} placeholder={f.placeholder} className={`${inputClass} resize-y leading-relaxed`} />;
    }
    const disabled = f.name === 'endDate' && checkboxField && !!item[checkboxField.name];
    return (
      <input
        {...common}
        ref={isLastNew && f.name === config.titleField && focusNewRef.current === 'pending'
          ? (el) => { if (el) focusNewRef.current = el; }
          : undefined}
        type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text'}
        step={f.step}
        disabled={disabled}
        placeholder={disabled ? tx("Hiện tại") : f.placeholder}
        className={inputClass}
      />
    );
  };

  return (
    <div className="space-y-4">
      {localItems.length === 0 && (
        <p className="text-sm text-slate-400">{tx("Chưa có mục nào.")}</p>
      )}

      {localItems.map((item, index) => {
        const isLastNew = index === localItems.length - 1 && isDraft(item);
        return (
          <div key={item.id} className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="min-w-0 truncate text-sm font-semibold text-slate-800">
                {item[config.titleField] || <span className="font-normal text-slate-400">{tx("Mục mới")}</span>}
                {isDraft(item) && (
                  <span className="ml-2 rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-700">
                    {tx("Chưa lưu")}
                  </span>
                )}
              </p>
              <button
                type="button"
                onClick={() => handleDelete(index)}
                className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" /> {tx("Xóa")}
              </button>
            </div>

            <FieldGrid>
              {mainFields.map((f) => (
                <Field key={f.name} label={f.label} required={f.required} span={f.name === config.titleField}>
                  {renderControl(f, item, index, isLastNew)}
                </Field>
              ))}

              {dateFields.length > 0 && (
                <div className="space-y-2 @md:col-span-2">
                  <div className={`grid gap-3 ${dateFields.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                    {dateFields.map((f) => (
                      <Field key={f.name} label={f.label} required={f.required}>
                        {renderControl(f, item, index, isLastNew)}
                      </Field>
                    ))}
                  </div>
                  {checkboxField && (
                    <label className="flex w-fit cursor-pointer items-center gap-2 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        checked={!!item[checkboxField.name]}
                        onChange={(e) => handleCheckbox(index, e.target.checked)}
                        className="h-4 w-4 rounded accent-brand-600"
                      />
                      {checkboxField.label}
                    </label>
                  )}
                </div>
              )}

              {textareaFields.map((f) => (
                <Field
                  key={f.name}
                  label={f.label}
                  span
                  hint={tx("Mỗi ý một dòng, bắt đầu bằng dấu \"-\" để hiện thành gạch đầu dòng.")}
                >
                  {renderControl(f, item, index, isLastNew)}
                </Field>
              ))}
            </FieldGrid>
          </div>
        );
      })}

      <button
        type="button"
        onClick={handleAdd}
        className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 px-3 py-2.5 text-sm font-medium text-brand-700 transition-colors hover:border-brand-400 hover:bg-brand-50"
      >
        <Plus className="h-4 w-4" /> {tx("Thêm")} {config.label.toLowerCase()}
      </button>
    </div>
  );
};

export default InlineEntryList;
