// Form tin tuyển dụng dùng chung cho JobCreatePage và JobEditPage.
import React, { useMemo, useState } from 'react';
import {
  Briefcase, Clock, GraduationCap, Laptop, Wallet, CalendarClock, FileText,
  CheckCircle2, Circle, Eye, PencilLine, Loader2, Send, Save, FileUp, X,
} from 'lucide-react';
import Button from '../common/Button';
import RichTextEditor from '../common/RichTextEditor';
import JobPreviewCard from '../shared/JobPreviewCard';
import { Field, inputClass } from '../candidate-profile/shared/formControls';
import { toSalaryNumber, validateSalaryRange } from '../shared/SalaryRangeFields';
import { cn } from '@/utils/cn';
import { isPast, parseServerDate } from '@/utils/serverDate';
import { tx } from '@/i18n';
import { JOB_INDUSTRIES, industryLabel } from '../shared/jobLabels';
import { confirmDialog } from '../common/ConfirmDialog';
import JdImportModal from './JdImportModal';
import { leftoverFromPreviousJd, mapJdToForm } from './jdToForm';

export const EMPTY_JOB = {
  title: '',
  location: '',
  salaryRange: '',
  salaryMin: '',
  salaryMax: '',
  workType: 'FULL_TIME',
  industry: '',
  expiresAt: '',
  description: '',
  requirements: '',
};

const WORK_TYPES = [
  { value: 'FULL_TIME', label: tx('Toàn thời gian'), icon: Briefcase },
  { value: 'PART_TIME', label: tx('Bán thời gian'), icon: Clock },
  { value: 'INTERNSHIP', label: tx('Thực tập'), icon: GraduationCap },
  { value: 'REMOTE', label: tx('Từ xa'), icon: Laptop },
];

const CITIES = ['Hà Nội', 'Hồ Chí Minh', 'Đà Nẵng', 'Hải Phòng', 'Cần Thơ', 'Bình Dương', 'Đồng Nai', 'Bắc Ninh'];
const DEADLINE_PRESETS = [15, 30, 45, 60];
/** Khớp JobPosting.MAX_EXTEND_DAYS ở backend: hạn nộp xa nhất khi tạo, sửa, gia hạn tin. */
const MAX_DEADLINE_DAYS = 365;
const maxDeadline = () => {
  const d = new Date();
  d.setDate(d.getDate() + MAX_DEADLINE_DAYS);
  return d;
};

const stripHtml = (html) => html?.replace(/<[^>]*>/g, '').trim() || '';
const pad = (n) => String(n).padStart(2, '0');
const toLocalInput = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const daysFromNow = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(23, 59, 0, 0);
  return toLocalInput(d);
};

/** Chuỗi lương hiển thị: dùng ô "hiển thị khác" nếu có, không thì tự ghép từ min/max. */
export function salaryLabel({ salaryRange, salaryMin, salaryMax }) {
  if (salaryRange?.trim()) return salaryRange.trim();
  const min = toSalaryNumber(salaryMin);
  const max = toSalaryNumber(salaryMax);
  if (min != null && max != null) return min === max ? `${min} triệu` : `${min} - ${max} triệu`;
  if (min != null) return `Từ ${min} triệu`;
  if (max != null) return `Đến ${max} triệu`;
  return '';
}

/** Dữ liệu gửi lên API: số lương dạng Integer, hạn nộp có giây, chuỗi lương tự ghép nếu bỏ trống. */
export function toJobPayload(form) {
  const payload = {
    ...form,
    title: form.title.trim(),
    location: form.location.trim(),
    salaryRange: salaryLabel(form),
    salaryMin: toSalaryNumber(form.salaryMin),
    salaryMax: toSalaryNumber(form.salaryMax),
  };
  if (payload.expiresAt?.length === 16) payload.expiresAt = `${payload.expiresAt}:00`;
  return payload;
}

function validate(form, { requireFutureDeadline }) {
  const errors = {};
  if (!form.title.trim()) errors.title = tx('Nhập tiêu đề công việc.');
  if (!form.location.trim()) errors.location = tx('Nhập địa điểm làm việc.');
  if (!form.industry) errors.industry = tx('Chọn lĩnh vực của tin.');
  if (!form.expiresAt) errors.expiresAt = tx('Chọn hạn nộp hồ sơ.');
  else if (requireFutureDeadline && isPast(form.expiresAt)) errors.expiresAt = tx('Hạn nộp phải sau thời điểm hiện tại.');
  else if (parseServerDate(form.expiresAt) > maxDeadline()) errors.expiresAt = tx('Hạn nộp tối đa {{days}} ngày kể từ hôm nay.', { days: MAX_DEADLINE_DAYS });
  const salaryError = validateSalaryRange(form);
  if (salaryError) errors.salary = salaryError;
  if (!stripHtml(form.description)) errors.description = tx('Mô tả công việc không được để trống.');
  if (!stripHtml(form.requirements)) errors.requirements = tx('Yêu cầu ứng viên không được để trống.');
  return errors;
}

function Section({ step, title, description, icon: Icon, children }) {
  return (
    <section className="card p-5 sm:p-6">
      <div className="mb-5 flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
          <Icon className="h-4 w-4" />
        </span>
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            <span className="mr-1.5 text-slate-400">{step}.</span>{title}
          </h2>
          {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
        </div>
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

/** Kết quả nhập JD, hiện tới khi người dùng đóng để không sót ô còn thiếu. */
function JdImportNotice({ result, onClose }) {
  return (
    <div role="status" className="mb-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <FileUp className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{tx('Đã điền {{n}} mục từ JD, hãy đọc lại trước khi gửi duyệt.', { n: result.filled.length })}</p>
        <ul className="mt-1 list-disc space-y-0.5 pl-5 text-amber-800">
          {result.missing.length > 0 && <li>{tx('Chưa đọc được: {{fields}}.', { fields: result.missing.join(', ') })}</li>}
          {result.warnings.map((w) => <li key={w}>{w}</li>)}
        </ul>
      </div>
      <button type="button" onClick={onClose} aria-label={tx('Ẩn thông báo')} className="shrink-0 rounded-md p-1 text-amber-700 hover:bg-amber-100">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

const FieldError = ({ children }) => (children ? <p className="mt-1 text-xs text-rose-600">{children}</p> : null);

/**
 * @param {object}   initialData   giá trị ban đầu (EMPTY_JOB khi đăng mới)
 * @param {object}   company       { companyName, logoUrl } cho phần xem trước
 * @param {'create'|'edit'} mode
 * @param {boolean}  submitting
 * @param {Function} onSubmit      (payload) => void, payload đã qua toJobPayload
 * @param {Function} onCancel
 */
export default function JobPostingForm({ initialData = EMPTY_JOB, company, mode = 'create', submitting, onSubmit, onCancel }) {
  const [form, setForm] = useState(() => ({ ...EMPTY_JOB, ...initialData }));
  const [errors, setErrors] = useState({});
  const [mobileTab, setMobileTab] = useState('form');
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const [importedValues, setImportedValues] = useState({}); // giữ cả khi người dùng đã ẩn thông báo

  const applyJd = async (jd) => {
    setImporting(false);
    const { values, filled, missing } = mapJdToForm(jd);
    // Hình thức luôn có giá trị mặc định nên không tính là nội dung người dùng đã nhập
    const overwrites = Object.keys(values).some((key) => key !== 'workType' && values[key] !== '' && stripHtml(String(form[key] ?? '')));
    if (overwrites && !(await confirmDialog({
      title: tx('Thay nội dung đang có?'),
      message: tx('Một số ô bạn đã nhập sẽ được thay bằng nội dung đọc từ JD.'),
      confirmText: tx('Thay bằng JD'),
    }))) return;
    setForm((prev) => ({ ...prev, ...leftoverFromPreviousJd(prev, importedValues, EMPTY_JOB), ...values }));
    setErrors({});
    setImportedValues(values);
    setImportResult({ filled, missing, warnings: jd.warnings || [] });
    setMobileTab('form');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const set = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => {
      const key = name === 'salaryMin' || name === 'salaryMax' ? 'salary' : name;
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };
  const bind = (name) => ({ name, value: form[name] ?? '', onChange: (e) => set(name, e.target.value) });

  const checks = useMemo(() => [
    { label: tx('Tiêu đề rõ vị trí'), ok: form.title.trim().length >= 8 },
    { label: tx('Địa điểm làm việc'), ok: !!form.location.trim() },
    { label: tx('Lĩnh vực'), ok: !!form.industry },
    { label: tx('Có mức lương cụ thể'), ok: toSalaryNumber(form.salaryMin) != null || toSalaryNumber(form.salaryMax) != null },
    { label: tx('Hạn nộp hồ sơ'), ok: !!form.expiresAt },
    { label: tx('Mô tả công việc chi tiết'), ok: stripHtml(form.description).length >= 80 },
    { label: tx('Yêu cầu ứng viên'), ok: stripHtml(form.requirements).length >= 40 },
  ], [form]);
  const done = checks.filter((c) => c.ok).length;

  const handleSubmit = (e) => {
    e.preventDefault();
    const found = validate(form, { requireFutureDeadline: mode === 'create' });
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setMobileTab('form');
      const first = document.querySelector(`[data-field="${Object.keys(found)[0]}"]`);
      first?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    onSubmit(toJobPayload(form));
  };

  const preview = (
    <JobPreviewCard
      formData={{ ...form, salaryRange: salaryLabel(form) }}
      companyName={company?.companyName}
      logoUrl={company?.logoUrl}
    />
  );

  const autoSalary = salaryLabel({ ...form, salaryRange: '' });

  return (
    <form onSubmit={handleSubmit} noValidate>
      {mode === 'create' && (
        <>
          <div className="card mb-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div>
              <p className="text-sm font-semibold text-slate-900">{tx('Đã có sẵn bản mô tả công việc (JD)?')}</p>
              <p className="mt-0.5 text-sm text-slate-500">{tx('Dán nội dung hoặc tải file Word, PDF, ảnh để điền sẵn form bên dưới.')}</p>
            </div>
            <Button type="button" variant="outline" className="shrink-0" onClick={() => setImporting(true)}>
              <FileUp className="h-4 w-4" /> {tx('Nhập từ JD có sẵn')}
            </Button>
          </div>
          <JdImportModal isOpen={importing} onClose={() => setImporting(false)} onParsed={applyJd} />
          {importResult && <JdImportNotice result={importResult} onClose={() => setImportResult(null)} />}
        </>
      )}
      {/* Chuyển form / xem trước trên màn hình nhỏ */}
      <div className="mb-4 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 xl:hidden">
        {[['form', PencilLine, tx('Soạn tin')], ['preview', Eye, tx('Xem trước')]].map(([key, Icon, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setMobileTab(key)}
            className={cn(
              'flex items-center justify-center gap-1.5 rounded-md py-1.5 text-sm font-medium transition-colors',
              mobileTab === key ? 'bg-surface text-slate-900 shadow-xs' : 'text-slate-500',
            )}
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className={cn('min-w-0 space-y-5', mobileTab !== 'form' && 'hidden xl:block')}>
          <Section step={1} icon={Briefcase} title={tx('Thông tin cơ bản')} description={tx('Ứng viên tìm việc chủ yếu theo tiêu đề và địa điểm.')}>
            <div data-field="title">
              <Field label={tx('Tiêu đề công việc')} required>
                <input {...bind('title')} maxLength={255} placeholder="VD: Senior ReactJS Developer" className={cn(inputClass, errors.title && 'border-rose-400')} />
              </Field>
              <FieldError>{errors.title}</FieldError>
            </div>
            <div data-field="location">
              <Field label={tx('Địa điểm làm việc')} required>
                <input {...bind('location')} list="job-form-cities" maxLength={255} placeholder={tx('VD: Hà Nội, hoặc Tòa nhà AB, Quận 1, TP.HCM')} className={cn(inputClass, errors.location && 'border-rose-400')} />
                <datalist id="job-form-cities">{CITIES.map((c) => <option key={c} value={c} />)}</datalist>
              </Field>
              <FieldError>{errors.location}</FieldError>
            </div>
            <div data-field="industry">
              <Field label={tx('Lĩnh vực')} required>
                {/* Danh sách cố định (khớp JobIndustry ở backend), dùng cho bộ lọc và các ô ngành nghề ở trang chủ */}
                <select {...bind('industry')} className={cn(inputClass, errors.industry && 'border-rose-400')}>
                  <option value="">{tx('Chọn lĩnh vực')}</option>
                  {JOB_INDUSTRIES.map((v) => <option key={v} value={v}>{industryLabel(v)}</option>)}
                </select>
              </Field>
              <FieldError>{errors.industry}</FieldError>
            </div>
            <div>
              <span className="mb-1.5 block text-xs font-medium text-slate-500">{tx('Hình thức làm việc')}</span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {WORK_TYPES.map(({ value, label, icon: Icon }) => {
                  const active = form.workType === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => set('workType', value)}
                      aria-pressed={active}
                      className={cn(
                        'flex flex-col items-center gap-1.5 rounded-xl border px-3 py-3 text-sm font-medium transition-colors',
                        active
                          ? 'border-brand-500 bg-brand-50 text-brand-700 ring-1 ring-brand-500'
                          : 'border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50',
                      )}
                    >
                      <Icon className="h-5 w-5" />
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          </Section>

          <Section step={2} icon={Wallet} title={tx('Lương và thời hạn')} description={tx('Tin có mức lương cụ thể được ứng viên lọc thấy và bấm xem nhiều hơn.')}>
            <div data-field="salary" className="grid gap-4 sm:grid-cols-2">
              {[['salaryMin', tx('Lương tối thiểu'), '15'], ['salaryMax', tx('Lương tối đa'), '25']].map(([name, label, ph]) => (
                <Field key={name} label={label}>
                  <span className="relative block">
                    <input
                      {...bind(name)}
                      type="number"
                      min={0}
                      max={1000}
                      inputMode="numeric"
                      placeholder={`VD: ${ph}`}
                      className={cn(inputClass, 'pr-24', errors.salary && 'border-rose-400')}
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">{tx('triệu/tháng')}</span>
                  </span>
                </Field>
              ))}
            </div>
            <FieldError>{errors.salary}</FieldError>
            <Field
              label={tx('Cách hiển thị mức lương (tuỳ chọn)')}
              hint={autoSalary
                ? tx('Để trống sẽ hiện "{{v}}".', { v: autoSalary })
                : tx('Để trống cả ba ô thì tin hiện "Thỏa thuận".')}
            >
              <input {...bind('salaryRange')} maxLength={100} placeholder={tx('VD: 15 - 25 triệu + thưởng dự án')} className={inputClass} />
            </Field>

            <div data-field="expiresAt" className="border-t border-slate-100 pt-4">
              <Field label={tx('Hạn nộp hồ sơ')} required>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <span className="relative block sm:w-64">
                    <CalendarClock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      {...bind('expiresAt')}
                      type="datetime-local"
                      min={toLocalInput(new Date())}
                      max={toLocalInput(maxDeadline())}
                      className={cn(inputClass, 'pl-9', errors.expiresAt && 'border-rose-400')}
                    />
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {DEADLINE_PRESETS.map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => set('expiresAt', daysFromNow(n))}
                        className="rounded-full border border-slate-200 px-3 py-1 text-xs font-medium text-slate-600 transition-colors hover:border-brand-400 hover:text-brand-700"
                      >
                        {tx('+{{n}} ngày', { n })}
                      </button>
                    ))}
                  </div>
                </div>
              </Field>
              <FieldError>{errors.expiresAt}</FieldError>
            </div>
          </Section>

          <Section step={3} icon={FileText} title={tx('Mô tả và yêu cầu')} description={tx('Dùng gạch đầu dòng để ứng viên đọc nhanh; AI dùng phần này để chấm độ phù hợp của CV.')}>
            <div data-field="description">
              <RichTextEditor
                label={tx('Mô tả công việc')}
                name="description"
                value={form.description}
                onChange={(e) => set('description', e.target.value)}
                required
                error={errors.description}
                placeholder={tx('Nhiệm vụ hằng ngày, dự án sẽ tham gia, quyền lợi...')}
              />
              <FieldError>{errors.description}</FieldError>
            </div>
            <div data-field="requirements">
              <RichTextEditor
                label={tx('Yêu cầu ứng viên')}
                name="requirements"
                value={form.requirements}
                onChange={(e) => set('requirements', e.target.value)}
                required
                error={errors.requirements}
                placeholder={tx('Kinh nghiệm, kỹ năng, bằng cấp cần có...')}
              />
              <FieldError>{errors.requirements}</FieldError>
            </div>
          </Section>
        </div>

        {/* Cột phải: độ hoàn thiện + xem trước */}
        <aside className={cn('space-y-5 xl:sticky xl:top-24', mobileTab !== 'preview' && 'hidden xl:block')}>
          <section className="card p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-slate-900">{tx('Độ hoàn thiện tin')}</h2>
              <span className="text-sm font-semibold text-brand-600">{done}/{checks.length}</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full bar-in rounded-full bg-brand-500 transition-all" style={{ width: `${(done / checks.length) * 100}%` }} />
            </div>
            <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs xl:grid-cols-1">
              {checks.map((c) => (
                <li key={c.label} className={cn('flex items-center gap-1.5', c.ok ? 'text-slate-500' : 'text-slate-700')}>
                  {c.ok
                    ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                    : <Circle className="h-3.5 w-3.5 shrink-0 text-slate-300" />}
                  {c.label}
                </li>
              ))}
            </ul>
          </section>
          <div className="xl:max-h-[calc(100vh-20rem)] xl:overflow-y-auto">{preview}</div>
        </aside>
      </div>

      {/* Thanh hành động dính đáy */}
      <div data-bottom-bar className="sticky bottom-0 z-20 -mx-4 mt-5 border-t border-slate-200 bg-surface/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-500">
            {mode === 'create'
              ? tx('Tin mới sẽ chờ admin duyệt trước khi hiện công khai.')
              : tx('Lưu thay đổi nội dung sẽ đưa tin về trạng thái chờ duyệt.')}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              {tx('Hủy')}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-brand-700 disabled:opacity-60 sm:flex-none"
            >
              {submitting
                ? <Loader2 className="h-4 w-4 animate-spin" />
                : mode === 'create' ? <Send className="h-4 w-4" /> : <Save className="h-4 w-4" />}
              {mode === 'create' ? tx('Gửi duyệt tin') : tx('Lưu thay đổi')}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
