import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import {
  AlertCircle, BadgeCheck, Briefcase, Building2, Calendar, Camera, CheckCircle2, ChevronRight, Circle, Clock, Edit3,
  ExternalLink, FileText, Globe, Heart, Info, MapPin, Send, Users,
} from "lucide-react";
import employerService from "@/features/employer/employerService";
import { getSession } from "@/features/auth/session";
import PageHeader from "@/components/common/PageHeader";
import Button, { buttonClasses } from "@/components/common/Button";
import { Field, FieldGrid, inputClass } from "@/components/candidate-profile/shared/formControls";
import {
  COMPANY_SIZES, CompanyLogo, INDUSTRY_SUGGESTIONS, companyCompleteness, companySizeLabel, hostOf, withProtocol,
} from "@/components/company/companyMeta";
import ThreadArt from "@/components/common/Threads/ThreadArt";
import { cn } from "@/utils/cn";
import { tx } from "@/i18n";

const EMPTY_FORM = { companyName: "", website: "", description: "", industry: "", companySize: "", foundedYear: "", address: "" };
const DESCRIPTION_GOOD = 200;
const THIS_YEAR = new Date().getFullYear();

const toForm = (p) => ({
  companyName: p.companyName || "",
  website: p.website || "",
  description: p.description || "",
  industry: p.industry || "",
  companySize: p.companySize || "",
  foundedYear: p.foundedYear ? String(p.foundedYear) : "",
  address: p.address || "",
});

const toPayload = (f) => ({
  companyName: f.companyName.trim(),
  website: f.website.trim(),
  description: f.description.trim(),
  industry: f.industry.trim(),
  companySize: f.companySize,
  foundedYear: f.foundedYear ? Number(f.foundedYear) : null,
  address: f.address.trim(),
});

const STATUS = {
  APPROVED: {
    icon: BadgeCheck, tone: "border-emerald-200 bg-emerald-50 text-emerald-800", iconTone: "text-emerald-600",
    title: tx("Đã xác minh"),
    text: tx("Trang công ty đang hiển thị công khai và bạn có thể đăng tin tuyển dụng."),
  },
  PENDING: {
    icon: Clock, tone: "border-amber-200 bg-amber-50 text-amber-800", iconTone: "text-amber-600",
    title: tx("Đang chờ duyệt"),
    text: tx("Quản trị viên sẽ xem hồ sơ trong thời gian sớm nhất. Trong lúc chờ, trang công ty chưa hiện công khai và chưa đăng được tin mới."),
  },
  REJECTED: {
    icon: AlertCircle, tone: "border-rose-200 bg-rose-50 text-rose-800", iconTone: "text-rose-600",
    title: tx("Bị từ chối"),
    text: tx("Vui lòng sửa hồ sơ theo lý do bên dưới rồi gửi duyệt lại."),
  },
};

function StatusCard({ status, reason }) {
  const cfg = STATUS[status] || STATUS.PENDING;
  const Icon = cfg.icon;
  return (
    <div className={cn("flex items-start gap-3 rounded-xl border p-4", cfg.tone)}>
      <Icon className={cn("mt-0.5 h-5 w-5 shrink-0", cfg.iconTone)} />
      <div className="min-w-0 text-sm">
        <p className="font-semibold">{cfg.title}</p>
        <p className="mt-0.5 opacity-90">{cfg.text}</p>
        {reason && status !== "APPROVED" && (
          <p className="mt-2 whitespace-pre-wrap rounded-lg bg-surface/70 px-3 py-2 text-slate-700">
            <span className="font-medium">{status === "REJECTED" ? tx("Lý do từ chối:") : tx("Lý do từ chối lần trước:")}</span> {reason}
          </p>
        )}
      </div>
    </div>
  );
}

function Section({ icon: Icon, title, description, children, className }) {
  return (
    <section className={cn("card p-5 sm:p-6", className)}>
      <div className="mb-4 flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
          <Icon className="h-4.5 w-4.5" />
        </span>
        <div>
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function InfoRow({ icon: Icon, label, children }) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
      <div className="min-w-0">
        <dt className="text-xs text-slate-400">{label}</dt>
        <dd className="font-medium text-slate-800">{children || <span className="font-normal italic text-slate-400">{tx("Chưa cập nhật")}</span>}</dd>
      </div>
    </div>
  );
}

/** Một dòng số liệu ở cột phụ; có `to` thì bấm được để mở trang tương ứng. */
function Stat({ icon: Icon, label, value, to }) {
  const body = (
    <>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
        <Icon className="h-4 w-4" />
      </span>
      <span className="flex-1 text-sm text-slate-600">{label}</span>
      <span className="text-lg font-bold text-slate-900">{value ?? "–"}</span>
      {to && <ChevronRight className="h-4 w-4 text-slate-300" />}
    </>
  );
  const cls = "flex items-center gap-3 rounded-lg px-2 py-2";
  return to ? (
    <Link to={to} className={cn(cls, "transition-colors hover:bg-slate-50")}>{body}</Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function PageSkeleton() {
  return (
    <div className="animate-pulse space-y-4">
      <div className="h-10 w-64 rounded-lg bg-slate-200" />
      <div className="h-20 rounded-xl bg-slate-100" />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="h-96 rounded-xl bg-slate-100" />
        <div className="h-72 rounded-xl bg-slate-100" />
      </div>
    </div>
  );
}

export default function CompanyProfilePage() {
  const userId = getSession()?.userId;
  const [profile, setProfile] = useState(null);
  const [hasProfile, setHasProfile] = useState(true);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState(null);
  const [saving, setSaving] = useState(false);
  const [totalApplications, setTotalApplications] = useState(null);
  const formRef = useRef(null);
  const pendingFocus = useRef(null);

  const load = async () => {
    try {
      const res = await employerService.getCompanyProfile(userId);
      setProfile(res.data);
      setHasProfile(true);
      return res.data;
    } catch {
      setHasProfile(false);
      setEditing(true);
      return null;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!userId) return;
    load();
    employerService.getDashboard(1)
      .then((res) => setTotalApplications(res.data?.totalApplications ?? null))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  // Bỏ URL ảnh xem trước cũ để không giữ bộ nhớ
  useEffect(() => () => { if (logoPreview) URL.revokeObjectURL(logoPreview); }, [logoPreview]);

  // Mở form rồi đưa con trỏ tới đúng ô (từ danh sách "cần bổ sung")
  useEffect(() => {
    if (!editing || !pendingFocus.current) return;
    const field = pendingFocus.current;
    pendingFocus.current = null;
    requestAnimationFrame(() => {
      const el = formRef.current?.querySelector(`[data-field="${field}"]`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      el?.querySelector("input, select, textarea")?.focus({ preventScroll: true });
    });
  }, [editing]);

  const startEdit = (field) => {
    setForm(profile ? toForm(profile) : EMPTY_FORM);
    setErrors({});
    setLogoFile(null);
    setLogoPreview(null);
    pendingFocus.current = field || null;
    setEditing(true);
    if (!field) window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cancelEdit = () => {
    setEditing(false);
    setLogoFile(null);
    setLogoPreview(null);
    setErrors({});
  };

  const set = (name) => (e) => {
    setForm((f) => ({ ...f, [name]: e.target.value }));
    if (errors[name]) setErrors((er) => ({ ...er, [name]: undefined }));
  };

  const onPickLogo = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error(tx("Ảnh tối đa 10MB."));
      return;
    }
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
  };

  const validate = () => {
    const er = {};
    if (!form.companyName.trim()) er.companyName = tx("Vui lòng nhập tên công ty.");
    const site = form.website.trim();
    if (site && !/^(https?:\/\/)?[^\s.]+\.[^\s]{2,}$/i.test(site)) er.website = tx("Website không hợp lệ.");
    if (form.foundedYear) {
      const y = Number(form.foundedYear);
      if (!Number.isInteger(y) || y < 1800 || y > THIS_YEAR) er.foundedYear = tx("Năm từ 1800 tới {{year}}.", { year: THIS_YEAR });
    }
    return er;
  };

  const payload = useMemo(() => toPayload(form), [form]);
  const changed = !profile || logoFile || JSON.stringify(payload) !== JSON.stringify(toPayload(toForm(profile)));

  const submit = async (e) => {
    e.preventDefault();
    const er = validate();
    setErrors(er);
    const first = Object.keys(er)[0];
    if (first) {
      formRef.current?.querySelector(`[data-field="${first}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (!changed) {
      setEditing(false);
      return;
    }
    const body = { ...payload, website: payload.website && withProtocol(payload.website) };
    setSaving(true);
    try {
      if (hasProfile) await employerService.updateProfile(userId, body);
      else await employerService.createProfile(userId, body);
      if (logoFile) await employerService.uploadLogo(userId, logoFile);
      await load();
      setEditing(false);
      setLogoFile(null);
      setLogoPreview(null);
      toast.success(tx("Đã lưu hồ sơ. Hồ sơ đang chờ quản trị viên duyệt."));
    } catch (err) {
      toast.error(err.response?.data?.message || tx("Có lỗi xảy ra khi cập nhật hồ sơ."));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <PageSkeleton />;

  const view = profile || {};
  const approved = view.verificationStatus === "APPROVED";
  const completeness = companyCompleteness(editing ? payload : view, !!(logoPreview || view.logoUrl));
  const missing = completeness.items.filter((i) => !i.done);
  const facts = [
    view.industry,
    view.companySize && companySizeLabel(view.companySize),
    view.foundedYear && tx("Thành lập {{year}}", { year: view.foundedYear }),
  ].filter(Boolean);

  const headerActions = !editing && hasProfile && (
    <>
      {approved && (
        <Link to={`/companies/${view.id}`} target="_blank" className={buttonClasses({ variant: "outline" })}>
          <ExternalLink className="h-4 w-4" /> {tx("Xem trang công khai")}
        </Link>
      )}
      <Button onClick={() => startEdit()}>
        <Edit3 className="h-4 w-4" /> {tx("Chỉnh sửa hồ sơ")}
      </Button>
    </>
  );

  return (
    <div className="mx-auto max-w-6xl pb-6">
      <PageHeader
        title={tx("Hồ sơ doanh nghiệp")}
        description={editing
          ? tx("Thông tin rõ ràng giúp hồ sơ được duyệt nhanh và tạo niềm tin với ứng viên.")
          : tx("Thông tin này hiển thị trên trang công ty và mọi tin tuyển dụng của bạn.")}
        actions={headerActions}
      />

      {hasProfile && !editing && (
        <div className="mb-5">
          <StatusCard status={view.verificationStatus} reason={view.rejectionReason} />
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        {/* Cột chính */}
        <div className="min-w-0 space-y-5">
          {!editing ? (
            <>
              <section className="card overflow-hidden">
                <div className="relative h-24 overflow-hidden bg-brand-50 sm:h-28"><ThreadArt className="absolute inset-0 h-full w-full" /></div>
                <div className="px-5 pb-6 sm:px-6">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                    <CompanyLogo company={view} className="-mt-12 h-24 w-24 sm:-mt-14 sm:h-28 sm:w-28" />
                    <div className="min-w-0 flex-1 sm:pt-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-display text-2xl font-bold text-slate-900">{view.companyName}</h2>
                        {approved && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                            <BadgeCheck className="h-3.5 w-3.5" /> {tx("Đã xác minh")}
                          </span>
                        )}
                      </div>
                      {facts.length > 0 ? (
                        <p className="mt-1 text-sm text-slate-500">{facts.join(" · ")}</p>
                      ) : (
                        <button type="button" onClick={() => startEdit("industry")} className="mt-1 block text-sm text-brand-600 hover:underline">
                          {tx("+ Thêm lĩnh vực, quy mô, năm thành lập")}
                        </button>
                      )}
                      {view.website && (
                        <a href={withProtocol(view.website)} target="_blank" rel="noopener noreferrer" className="mt-2 flex w-fit items-center gap-1.5 text-sm font-medium text-brand-600 hover:underline">
                          <Globe className="h-4 w-4" /> {hostOf(view.website)}
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </section>

              <Section icon={FileText} title={tx("Giới thiệu công ty")}>
                {view.description ? (
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{view.description}</p>
                ) : (
                  <div className="rounded-lg border border-dashed border-slate-300 p-5 text-center">
                    <p className="text-sm text-slate-500">{tx("Chưa có phần giới thiệu. Ứng viên muốn biết công ty làm gì, văn hoá và phúc lợi ra sao.")}</p>
                    <Button variant="outline" size="sm" className="mt-3" onClick={() => startEdit("description")}>
                      {tx("Viết giới thiệu")}
                    </Button>
                  </div>
                )}
              </Section>

              <Section icon={Info} title={tx("Thông tin chung")}>
                <dl className="grid gap-4 text-sm sm:grid-cols-2">
                  <InfoRow icon={Briefcase} label={tx("Lĩnh vực")}>{view.industry}</InfoRow>
                  <InfoRow icon={Users} label={tx("Quy mô")}>{companySizeLabel(view.companySize)}</InfoRow>
                  <InfoRow icon={Calendar} label={tx("Năm thành lập")}>{view.foundedYear}</InfoRow>
                  <InfoRow icon={Globe} label="Website">{view.website && hostOf(view.website)}</InfoRow>
                  <div className="sm:col-span-2">
                    <InfoRow icon={MapPin} label={tx("Trụ sở")}>{view.address}</InfoRow>
                  </div>
                </dl>
              </Section>
            </>
          ) : (
            <form ref={formRef} onSubmit={submit} noValidate className="space-y-5">
              {approved && (
                <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                  <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                  <p>{tx("Lưu thay đổi sẽ gửi hồ sơ duyệt lại. Trong lúc chờ, trang công ty tạm ẩn khỏi danh sách công khai và chưa đăng được tin mới; các tin đang mở vẫn hiển thị.")}</p>
                </div>
              )}

              <Section icon={Building2} title={tx("Nhận diện thương hiệu")} description={tx("Logo và tên hiển thị trên trang công ty và từng tin tuyển dụng.")}>
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                  <label data-field="logo" className="group relative block h-28 w-28 shrink-0 cursor-pointer">
                    <CompanyLogo company={{ ...view, companyName: form.companyName }} src={logoPreview} className="h-28 w-28 border-2" />
                    <span className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-1 rounded-2xl bg-slate-900/55 text-xs font-medium text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                      <Camera className="h-5 w-5" /> {tx("Đổi logo")}
                    </span>
                    <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" onChange={onPickLogo} className="sr-only" />
                  </label>
                  <div className="min-w-0 flex-1 space-y-3">
                    <div data-field="companyName">
                      <Field label={tx("Tên công ty")} required>
                        <input className={cn(inputClass, errors.companyName && "border-rose-400")} value={form.companyName} onChange={set("companyName")} maxLength={255} placeholder={tx("VD: Công ty TNHH Worklify")} />
                      </Field>
                      {errors.companyName && <p className="mt-1 text-xs text-rose-600">{errors.companyName}</p>}
                    </div>
                    <p className="text-xs text-slate-400">
                      {logoFile
                        ? tx("Ảnh mới: {{name}}", { name: logoFile.name })
                        : tx("Logo: PNG, JPG, GIF hoặc WebP, nên là ảnh vuông từ 400×400px.")}
                    </p>
                  </div>
                </div>
              </Section>

              <Section icon={Info} title={tx("Thông tin chung")} description={tx("Không bắt buộc, nhưng giúp ứng viên hình dung về công ty.")}>
                <FieldGrid className="gap-4">
                  <div data-field="industry" className="min-w-0">
                    <Field label={tx("Lĩnh vực")}>
                      <input className={inputClass} list="company-industries" value={form.industry} onChange={set("industry")} maxLength={100} placeholder={tx("VD: Công nghệ thông tin")} />
                    </Field>
                    <datalist id="company-industries">
                      {INDUSTRY_SUGGESTIONS.map((i) => <option key={i} value={i} />)}
                    </datalist>
                  </div>
                  <div data-field="companySize" className="min-w-0">
                    <Field label={tx("Quy mô nhân sự")}>
                      <select className={inputClass} value={form.companySize} onChange={set("companySize")}>
                        <option value="">{tx("Chọn quy mô")}</option>
                        {COMPANY_SIZES.map((s) => <option key={s} value={s}>{companySizeLabel(s)}</option>)}
                      </select>
                    </Field>
                  </div>
                  <div data-field="foundedYear" className="min-w-0">
                    <Field label={tx("Năm thành lập")}>
                      <input type="number" inputMode="numeric" min={1800} max={THIS_YEAR} className={cn(inputClass, errors.foundedYear && "border-rose-400")} value={form.foundedYear} onChange={set("foundedYear")} placeholder={String(THIS_YEAR - 5)} />
                    </Field>
                    {errors.foundedYear && <p className="mt-1 text-xs text-rose-600">{errors.foundedYear}</p>}
                  </div>
                  <div data-field="website" className="min-w-0">
                    <Field label="Website">
                      <input type="url" className={cn(inputClass, errors.website && "border-rose-400")} value={form.website} onChange={set("website")} maxLength={255} placeholder="https://congty.vn" />
                    </Field>
                    {errors.website && <p className="mt-1 text-xs text-rose-600">{errors.website}</p>}
                  </div>
                  <div data-field="address" className="min-w-0 @md:col-span-2">
                    <Field label={tx("Địa chỉ trụ sở")}>
                      <input className={inputClass} value={form.address} onChange={set("address")} maxLength={255} placeholder={tx("Số nhà, đường, quận/huyện, tỉnh/thành phố")} />
                    </Field>
                  </div>
                </FieldGrid>
              </Section>

              <Section icon={FileText} title={tx("Giới thiệu công ty")} description={tx("Nên có: công ty làm gì, sản phẩm/khách hàng, văn hoá làm việc, phúc lợi nổi bật.")}>
                <div data-field="description">
                  <textarea
                    rows={9}
                    className={cn(inputClass, "resize-y leading-relaxed")}
                    value={form.description}
                    onChange={set("description")}
                    placeholder={tx("VD: FinNova phát triển ví điện tử cho doanh nghiệp vừa và nhỏ, phục vụ hơn 2.000 khách hàng. Đội ngũ 150 người, làm việc theo Scrum, hybrid 2 ngày/tuần...")}
                  />
                  <p className={cn("mt-1 text-xs", form.description.trim().length >= DESCRIPTION_GOOD ? "text-emerald-600" : "text-slate-400")}>
                    {form.description.trim().length >= DESCRIPTION_GOOD
                      ? tx("{{n}} ký tự, đủ chi tiết", { n: form.description.trim().length })
                      : tx("{{n}}/{{min}} ký tự để giới thiệu đủ chi tiết", { n: form.description.trim().length, min: DESCRIPTION_GOOD })}
                  </p>
                </div>
              </Section>

              {/* Thanh hành động dính đáy */}
              <div data-bottom-bar className="sticky bottom-0 z-20 -mx-4 border-t border-slate-200 bg-surface/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-slate-500">{tx("Hồ sơ sau khi lưu sẽ được quản trị viên duyệt lại.")}</p>
                  <div className="flex gap-2">
                    {hasProfile && (
                      <Button type="button" variant="outline" onClick={cancelEdit} disabled={saving}>{tx("Hủy")}</Button>
                    )}
                    <Button type="submit" isLoading={saving} disabled={hasProfile && !changed}>
                      <Send className="h-4 w-4" /> {hasProfile ? tx("Lưu và gửi duyệt") : tx("Tạo hồ sơ")}
                    </Button>
                  </div>
                </div>
              </div>
            </form>
          )}
        </div>

        {/* Cột phụ */}
        <aside className="space-y-5 lg:sticky lg:top-6 lg:self-start">
          {hasProfile && !editing && (
            <section className="card p-5">
              <h2 className="text-sm font-semibold text-slate-900">{tx("Hoạt động tuyển dụng")}</h2>
              <div className="-mx-2 mt-2 space-y-0.5">
                <Stat icon={Briefcase} label={tx("Tin đang mở")} value={view.activeJobsCount} to="/employer/jobs" />
                <Stat icon={Users} label={tx("Đơn ứng tuyển")} value={totalApplications} to="/employer/applications" />
                <Stat icon={Heart} label={tx("Lượt thích")} value={view.likeCount} />
              </div>
            </section>
          )}

          <section className="card p-5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-sm font-semibold text-slate-900">{tx("Mức hoàn thiện")}</h2>
              <span className={cn("text-sm font-bold", completeness.percent === 100 ? "text-emerald-600" : "text-brand-600")}>{completeness.percent}%</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className={cn("h-full bar-in rounded-full transition-all", completeness.percent === 100 ? "bg-emerald-500" : "bg-brand-500")}
                style={{ width: `${completeness.percent}%` }}
              />
            </div>
            <ul className="mt-4 space-y-2 text-sm">
              {completeness.items.map((item) => (
                <li key={item.field}>
                  {item.done ? (
                    <span className="flex items-center gap-2 text-slate-500">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" /> {item.label}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => (editing ? formRef.current?.querySelector(`[data-field="${item.field}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" }) : startEdit(item.field))}
                      className="flex w-full items-center gap-2 text-left text-slate-700 hover:text-brand-600"
                    >
                      <Circle className="h-4 w-4 shrink-0 text-slate-300" /> {item.label}
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {missing.length > 0 && !editing && (
              <Button variant="outline" size="sm" className="mt-4 w-full" onClick={() => startEdit(missing[0].field)}>
                {tx("Bổ sung {{n}} mục còn thiếu", { n: missing.length })}
              </Button>
            )}
          </section>

          {editing && (
            <section className="card p-5 text-sm text-slate-600">
              <h2 className="text-sm font-semibold text-slate-900">{tx("Mẹo để được duyệt nhanh")}</h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-4">
                <li>{tx("Tên công ty đúng như trên giấy phép kinh doanh.")}</li>
                <li>{tx("Website và địa chỉ trụ sở có thật, kiểm tra được.")}</li>
                <li>{tx("Giới thiệu cụ thể, không chứa thông tin liên hệ cá nhân hay lời hứa thu nhập.")}</li>
              </ul>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
