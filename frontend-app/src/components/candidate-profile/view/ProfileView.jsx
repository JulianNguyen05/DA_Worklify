// src/components/candidate-profile/view/ProfileView.jsx
// Chế độ XEM hồ sơ ứng viên (chủ hồ sơ ở /candidate/profile và NTD ở trang xem hồ sơ ứng viên).
// Bố cục cố định: đầu trang (ảnh, tên, chức danh, liên hệ) + 2 cột cao theo nội dung, không có
// thanh cuộn trong ô. Thứ tự và trạng thái ẩn/hiện các mục lấy từ layout người dùng đã lưu
// (chỉnh ở chế độ "Chỉnh sửa hồ sơ" — ProfileEditor, cùng bố cục, kéo thả mục trong từng cột).
import React, { useMemo } from 'react';
import {
  Phone, Mail, MapPin, Calendar, Globe, Link2, Code2, ExternalLink, Plus, CheckCircle2, Circle,
} from 'lucide-react';
import Avatar from '../../common/Avatar';
import { BLOCK_META, BLOCK_ICON } from '../shared/blockConfig';
import { getFileUrl } from '../../../utils/fileUrl';
import { useShell } from '@/components/common/PageBand';
import ThreadArt from '@/components/common/Threads/ThreadArt';
import { tx } from '@/i18n';
import { safeUrl } from '@/utils/safeUrl';

// Mục nào nằm ở cột chính / cột phụ. PERSONAL_INFO, AVATAR, SOCIAL_LINKS hiện ở đầu trang.
const MAIN_BLOCKS = ['EXPERIENCE', 'EDUCATION', 'PROJECT', 'ACTIVITY', 'AWARD'];
const SIDE_BLOCKS = ['SKILL', 'LANGUAGE', 'CERTIFICATION', 'HOBBY'];

// Trình độ kỹ năng: giá trị lưu là tiếng Việt (InlineReferenceEntryList); dữ liệu cũ có thể là enum tiếng Anh.
const SKILL_LEVELS = ['Cơ bản', 'Trung bình', 'Thành thạo', 'Chuyên gia'];
const LEGACY_SKILL_LEVEL = { BEGINNER: 'Cơ bản', INTERMEDIATE: 'Trung bình', ADVANCED: 'Thành thạo', EXPERT: 'Chuyên gia' };
const normalizeSkillLevel = (level) => LEGACY_SKILL_LEVEL[String(level || '').toUpperCase()] || level || '';

const EMPLOYMENT_TYPE_LABEL = {
  FULL_TIME: tx('Toàn thời gian'), PART_TIME: tx('Bán thời gian'), INTERNSHIP: tx('Thực tập'), FREELANCE: 'Freelance',
};

/** "yyyy-mm-dd" → "08/2022" (không qua Date để tránh lệch múi giờ). */
const monthYear = (iso) => {
  if (!iso) return '';
  const [y, m] = String(iso).split('-');
  return m ? `${m}/${y}` : y;
};
const fullDate = (iso) => {
  if (!iso) return '';
  const [y, m, d] = String(iso).split('-');
  return d ? `${d}/${m}/${y}` : iso;
};
const period = (start, end, isCurrent) => {
  const from = monthYear(start);
  const to = isCurrent ? tx('Hiện tại') : monthYear(end);
  if (!from && !to) return '';
  return [from, to].filter(Boolean).join(' – ');
};
/** Số năm/tháng giữa 2 mốc (hiển thị cạnh kinh nghiệm, ví dụ "2 năm 4 tháng"). */
const duration = (start, end, isCurrent) => {
  if (!start) return '';
  const [sy, sm] = String(start).split('-').map(Number);
  const endDate = isCurrent || !end ? new Date() : null;
  const [ey, em] = endDate ? [endDate.getFullYear(), endDate.getMonth() + 1] : String(end).split('-').map(Number);
  const months = (ey - sy) * 12 + (em - sm) + 1;
  if (!Number.isFinite(months) || months <= 0) return '';
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return [years && tx('{{n}} năm', { n: years }), rest && tx('{{n}} tháng', { n: rest })].filter(Boolean).join(' ');
};

const prettyUrl = (url) => String(url).replace(/^https?:\/\//i, '').replace(/\/$/, '');

/** Mô tả nhập ở textarea: dòng bắt đầu bằng "-", "•", "*" thành gạch đầu dòng, còn lại là đoạn văn. */
function RichDescription({ text }) {
  if (!text) return null;
  const lines = String(text).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const blocks = [];
  lines.forEach((line) => {
    const bullet = line.match(/^[-•*+]\s*(.*)$/);
    if (bullet) {
      const last = blocks[blocks.length - 1];
      if (last?.type === 'ul') last.items.push(bullet[1]);
      else blocks.push({ type: 'ul', items: [bullet[1]] });
    } else {
      blocks.push({ type: 'p', text: line });
    }
  });
  return (
    <div className="mt-2 space-y-1.5 text-sm leading-relaxed text-slate-600">
      {blocks.map((b, i) => (b.type === 'ul' ? (
        <ul key={i} className="list-disc space-y-1 pl-5 marker:text-slate-400">
          {b.items.map((it, j) => <li key={j}>{it}</li>)}
        </ul>
      ) : <p key={i}>{b.text}</p>))}
    </div>
  );
}

function Section({ blockType, count, children }) {
  const Icon = BLOCK_ICON[blockType];
  return (
    <section className="card p-5 sm:p-6">
      <h2 className="flex items-center gap-2.5 text-base font-semibold text-slate-900">
        {Icon && (
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
            <Icon className="h-4 w-4" />
          </span>
        )}
        {blockType === 'SUMMARY' ? tx('Giới thiệu') : BLOCK_META[blockType]?.label}
        {count > 0 && <span className="text-sm font-normal text-slate-400">· {count}</span>}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Danh sách dạng dòng thời gian (kinh nghiệm, học vấn, hoạt động, dự án). */
function Timeline({ items, render }) {
  return (
    <ol className="relative space-y-5 border-l border-slate-200 pl-5">
      {items.map((item, i) => (
        <li key={item.id ?? i} className="relative">
          <span className="absolute -left-[26.5px] top-1.5 h-3 w-3 rounded-full border-2 border-brand-500 bg-surface" />
          {render(item)}
        </li>
      ))}
    </ol>
  );
}

function EntryHeader({ title, subtitle, meta, side }) {
  return (
    <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
      <div className="min-w-0">
        <h3 className="text-[15px] font-semibold text-slate-900">{title}</h3>
        {subtitle && <p className="text-sm text-slate-600">{subtitle}</p>}
        {meta && <p className="mt-0.5 text-xs text-slate-500">{meta}</p>}
      </div>
      {side && <p className="shrink-0 text-xs font-medium text-slate-500 sm:pt-1 sm:text-right">{side}</p>}
    </div>
  );
}

const MAIN_RENDERERS = {
  EXPERIENCE: (items) => (
    <Timeline
      items={items}
      render={(e) => (
        <>
          <EntryHeader
            title={e.position || e.companyName}
            subtitle={e.position ? e.companyName : null}
            meta={[EMPLOYMENT_TYPE_LABEL[e.employmentType], e.location].filter(Boolean).join(' · ')}
            side={[period(e.startDate, e.endDate, e.isCurrent), duration(e.startDate, e.endDate, e.isCurrent)].filter(Boolean).join(' · ')}
          />
          <RichDescription text={e.description} />
        </>
      )}
    />
  ),
  EDUCATION: (items) => (
    <Timeline
      items={items}
      render={(e) => (
        <>
          <EntryHeader
            title={e.schoolName}
            subtitle={[e.degree, e.major].filter(Boolean).join(' · ')}
            meta={e.gpa ? `GPA ${e.gpa}` : null}
            side={period(e.startDate, e.endDate, e.isCurrent)}
          />
          <RichDescription text={e.description} />
        </>
      )}
    />
  ),
  PROJECT: (items) => (
    <div className="space-y-4">
      {items.map((p, i) => {
        const href = safeUrl(p.projectUrl);
        const tech = String(p.techStack || '').split(',').map((t) => t.trim()).filter(Boolean);
        return (
          <article key={p.id ?? i} className="rounded-xl border border-slate-200 p-4">
            <EntryHeader
              title={href ? (
                <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 hover:text-brand-700">
                  {p.projectName} <ExternalLink className="h-3.5 w-3.5" />
                </a>
              ) : p.projectName}
              subtitle={p.role}
              side={period(p.startDate, p.endDate, p.isCurrent)}
            />
            <RichDescription text={p.description} />
            {tech.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {tech.map((t) => (
                  <span key={t} className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">{t}</span>
                ))}
              </div>
            )}
          </article>
        );
      })}
    </div>
  ),
  ACTIVITY: (items) => (
    <Timeline
      items={items}
      render={(a) => (
        <>
          <EntryHeader title={a.role || a.organization} subtitle={a.role ? a.organization : null} side={period(a.startDate, a.endDate, a.isCurrent)} />
          <RichDescription text={a.description} />
        </>
      )}
    />
  ),
  AWARD: (items) => (
    <ul className="space-y-4">
      {items.map((a, i) => (
        <li key={a.id ?? i}>
          <EntryHeader title={a.title} subtitle={a.issuer} side={monthYear(a.awardedDate)} />
          <RichDescription text={a.description} />
        </li>
      ))}
    </ul>
  ),
};

function LevelDots({ value, scale }) {
  const idx = scale.indexOf(value);
  if (idx < 0) return null;
  return (
    <span className="flex gap-0.5" aria-hidden="true">
      {scale.map((_, i) => (
        <span key={i} className={`h-1.5 w-3 rounded-full ${i <= idx ? 'bg-brand-500' : 'bg-slate-200'}`} />
      ))}
    </span>
  );
}

const SIDE_RENDERERS = {
  SKILL: (items) => {
    // Nhóm theo trình độ, cao trước; trình độ lạ (không có trong thang) để cuối.
    const groups = new Map();
    items.forEach((s) => {
      const level = normalizeSkillLevel(s.level);
      if (!groups.has(level)) groups.set(level, []);
      groups.get(level).push(s);
    });
    const ordered = [...groups.entries()].sort(
      ([a], [b]) => (SKILL_LEVELS.indexOf(b) + 1 || -1) - (SKILL_LEVELS.indexOf(a) + 1 || -1),
    );
    return (
      <div className="space-y-4">
        {ordered.map(([level, skills]) => (
          <div key={level || 'none'}>
            {level && (
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500">{tx(level)}</span>
                <LevelDots value={level} scale={SKILL_LEVELS} />
              </div>
            )}
            <div className="flex flex-wrap gap-1.5">
              {skills.map((s, i) => (
                <span key={s.id ?? i} className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-sm font-medium text-slate-700">
                  {s.skillName}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  },
  LANGUAGE: (items) => (
    <ul className="space-y-2.5">
      {items.map((l, i) => (
        <li key={l.id ?? i} className="flex items-center justify-between gap-3 text-sm">
          <span className="font-medium text-slate-800">{l.languageName}</span>
          <span className="flex items-center gap-2 text-xs text-slate-500">
            {l.proficiency && tx(l.proficiency)}
            <LevelDots value={l.proficiency} scale={['Cơ bản', 'Trung cấp', 'Thành thạo', 'Bản ngữ']} />
          </span>
        </li>
      ))}
    </ul>
  ),
  CERTIFICATION: (items) => (
    <ul className="space-y-3">
      {items.map((c, i) => {
        const href = safeUrl(c.credentialUrl);
        return (
          <li key={c.id ?? i} className="text-sm">
            <p className="font-medium text-slate-800">
              {href ? (
                <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-brand-700">
                  {c.name} <ExternalLink className="h-3 w-3" />
                </a>
              ) : c.name}
            </p>
            <p className="text-xs text-slate-500">
              {[c.issuingOrg, c.issueDate && monthYear(c.issueDate), c.expiryDate && tx('hết hạn {{date}}', { date: monthYear(c.expiryDate) })]
                .filter(Boolean).join(' · ')}
            </p>
          </li>
        );
      })}
    </ul>
  ),
  HOBBY: (items) => (
    <div className="flex flex-wrap gap-1.5">
      {items.map((h, i) => (
        <span key={h.id ?? i} className="rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-700">{h.name}</span>
      ))}
    </div>
  ),
};

/** Các mục tính % hoàn thiện; mục nào thiếu thì hiện trong thẻ "Bổ sung hồ sơ". */
const COMPLETENESS_CHECKS = [
  { key: 'avatar', label: tx('Ảnh đại diện'), done: (d) => !!d.profile?.avatarUrl },
  { key: 'headline', label: tx('Chức danh'), done: (d) => !!d.profile?.headline },
  { key: 'summary', label: tx('Phần giới thiệu bản thân'), done: (d) => !!d.profile?.summary },
  { key: 'contact', label: tx('Số điện thoại và địa chỉ'), done: (d) => !!(d.profile?.phone && d.profile?.address) },
  { key: 'experiences', label: tx('Kinh nghiệm làm việc'), done: (d) => (d.experiences || []).length > 0 },
  { key: 'educations', label: tx('Học vấn'), done: (d) => (d.educations || []).length > 0 },
  { key: 'skills', label: tx('Ít nhất 3 kỹ năng'), done: (d) => (d.skills || []).length >= 3 },
  { key: 'projects', label: tx('Dự án'), done: (d) => (d.projects || []).length > 0 },
  { key: 'languages', label: tx('Ngoại ngữ'), done: (d) => (d.languages || []).length > 0 },
  { key: 'certifications', label: tx('Chứng chỉ'), done: (d) => (d.certifications || []).length > 0 },
  { key: 'links', label: tx('LinkedIn, GitHub hoặc website'), done: (d) => !!(d.profile?.linkedinUrl || d.profile?.githubUrl || d.profile?.websiteUrl) },
];

function ProgressRing({ percent }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative h-16 w-16 shrink-0">
      <svg viewBox="0 0 64 64" className="h-16 w-16 -rotate-90">
        <circle cx="32" cy="32" r={r} fill="none" strokeWidth="6" className="stroke-slate-200" />
        <circle
          cx="32" cy="32" r={r} fill="none" strokeWidth="6" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - percent / 100)}
          className={percent >= 80 ? 'stroke-emerald-500' : percent >= 50 ? 'stroke-brand-500' : 'stroke-amber-500'}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-sm font-bold tabular-nums text-slate-900">{percent}%</span>
    </div>
  );
}

function CompletenessCard({ checks, onStartEdit }) {
  const doneCount = checks.filter((c) => c.ok).length;
  const percent = Math.round((doneCount / checks.length) * 100);
  const missing = checks.filter((c) => !c.ok);
  return (
    <section className="card p-5 sm:p-6">
      <div className="flex items-center gap-4">
        <ProgressRing percent={percent} />
        <div>
          <h2 className="text-base font-semibold text-slate-900">{tx('Mức độ hoàn thiện hồ sơ')}</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            {missing.length === 0
              ? tx('Hồ sơ đã đầy đủ. Nhà tuyển dụng sẽ thấy đủ thông tin về bạn.')
              : tx('Hồ sơ càng đầy đủ, AI chấm điểm phù hợp càng chính xác.')}
          </p>
        </div>
      </div>
      {missing.length > 0 && (
        <>
          <ul className="mt-4 space-y-1.5">
            {checks.map((c) => (
              <li key={c.key} className={`flex items-center gap-2 text-sm ${c.ok ? 'text-slate-400 line-through' : 'text-slate-700'}`}>
                {c.ok
                  ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                  : <Circle className="h-4 w-4 shrink-0 text-slate-300" />}
                {c.label}
              </li>
            ))}
          </ul>
          {onStartEdit && (
            <button
              type="button"
              onClick={onStartEdit}
              className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
            >
              <Plus className="h-4 w-4" /> {tx('Bổ sung hồ sơ')}
            </button>
          )}
        </>
      )}
    </section>
  );
}

function ContactChip({ icon: Icon, children, href }) {
  const cls = 'inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-surface px-3 py-1 text-sm text-slate-600';
  const content = (<><Icon className="h-3.5 w-3.5 shrink-0 text-slate-400" /><span className="truncate max-w-[240px]">{children}</span></>);
  return href
    ? <a href={href} target="_blank" rel="noopener noreferrer" className={`${cls} transition-colors hover:border-brand-300 hover:text-brand-700`}>{content}</a>
    : <span className={cls}>{content}</span>;
}

/**
 * @param {object}   profileData  response getFullProfile (profile + các danh sách + layout)
 * @param {Array}    layout       [{ blockType, position, visible }] đã sắp theo position
 * @param {boolean}  isOwner      true: hiện thẻ hoàn thiện hồ sơ và gợi ý mục trống
 * @param {Function} [onStartEdit] chuyển sang chế độ chỉnh sửa (chỉ chủ hồ sơ)
 */
export default function ProfileView({ profileData, layout, isOwner = false, onStartEdit }) {
  const profile = profileData?.profile || {};
  const visible = useMemo(() => {
    const map = {};
    (layout || []).forEach((l) => { map[l.blockType] = l.visible !== false; });
    return (type) => map[type] ?? true;
  }, [layout]);
  const order = useMemo(() => {
    const pos = {};
    (layout || []).forEach((l, i) => { pos[l.blockType] = l.position ?? i; });
    return (types) => [...types].sort((a, b) => (pos[a] ?? 99) - (pos[b] ?? 99));
  }, [layout]);

  const itemsOf = (type) => profileData?.[BLOCK_META[type]?.dataKey] || [];
  // Chỉ hiện mục đang bật VÀ có dữ liệu; mục trống không chiếm chỗ (chủ hồ sơ thấy chúng trong thẻ hoàn thiện).
  const mainBlocks = order(MAIN_BLOCKS).filter((t) => visible(t) && itemsOf(t).length > 0);
  const sideBlocks = order(SIDE_BLOCKS).filter((t) => visible(t) && itemsOf(t).length > 0);

  const showInfo = visible('PERSONAL_INFO');
  const showLinks = visible('SOCIAL_LINKS');
  const showAvatar = visible('AVATAR');

  const contacts = showInfo ? [
    profile.phone && { icon: Phone, text: profile.phone, href: `tel:${profile.phone}` },
    profile.emailContact && { icon: Mail, text: profile.emailContact, href: `mailto:${profile.emailContact}` },
    profile.address && { icon: MapPin, text: profile.address },
    (profile.gender || profile.dob) && { icon: Calendar, text: [profile.gender && tx(profile.gender), fullDate(profile.dob)].filter(Boolean).join(' · ') },
  ].filter(Boolean) : [];
  const links = showLinks ? [
    { icon: Link2, url: profile.linkedinUrl },
    { icon: Code2, url: profile.githubUrl },
    { icon: Globe, url: profile.websiteUrl },
  ].map((l) => ({ ...l, href: safeUrl(l.url) })).filter((l) => l.href) : [];

  const checks = COMPLETENESS_CHECKS.map((c) => ({ ...c, ok: c.done(profileData || {}) }));
  const latestJob = itemsOf('EXPERIENCE').find((e) => e.isCurrent) || itemsOf('EXPERIENCE')[0];
  const hasAnyContent = (showInfo && profile.summary) || mainBlocks.length > 0 || sideBlocks.length > 0;

  // Trang của ứng viên đã có dải đầu trang nên bỏ bìa; NTD xem hồ sơ thì giữ bìa
  const cover = useShell() !== 'main';

  return (
    <div className={cover ? 'mx-auto w-full max-w-6xl space-y-5' : 'relative mt-4 space-y-5'}>
      {/* ── Đầu trang ─────────────────────────────────────── */}
      <section className="card overflow-hidden">
        {cover && <div className="relative h-24 overflow-hidden bg-brand-50 sm:h-28"><ThreadArt className="absolute inset-0 h-full w-full" /></div>}
        <div className={cover ? 'px-5 pb-6 sm:px-8' : 'p-5 sm:p-8'}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-6">
            <Avatar
              src={showAvatar && profile.avatarUrl ? getFileUrl(profile.avatarUrl) : null}
              name={profile.fullName}
              className={`h-24 w-24 text-3xl ring-4 ring-[var(--color-surface)] sm:h-28 sm:w-28 ${cover ? '-mt-12 sm:-mt-14' : ''}`}
            />
            <div className="min-w-0 flex-1 sm:pt-4">
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                {profile.fullName || tx('Ứng viên ẩn danh')}
              </h2>
              {profile.headline && <p className="mt-1 text-base text-slate-600">{profile.headline}</p>}
              {latestJob && (
                <p className="mt-1 text-sm text-slate-500">
                  {latestJob.isCurrent ? tx('Đang làm tại {{company}}', { company: latestJob.companyName }) : latestJob.companyName}
                </p>
              )}
            </div>
          </div>
          {(contacts.length > 0 || links.length > 0) && (
            <div className="mt-5 flex flex-wrap gap-2">
              {contacts.map((c) => <ContactChip key={c.text} icon={c.icon} href={c.href}>{c.text}</ContactChip>)}
              {links.map((l) => <ContactChip key={l.href} icon={l.icon} href={l.href}>{prettyUrl(l.url)}</ContactChip>)}
            </div>
          )}
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* ── Cột chính ───────────────────────────────────── */}
        <div className="min-w-0 space-y-5">
          {showInfo && profile.summary && (
            <Section blockType="SUMMARY">
              <RichDescription text={profile.summary} />
            </Section>
          )}
          {mainBlocks.map((type) => (
            <Section key={type} blockType={type} count={itemsOf(type).length}>
              {MAIN_RENDERERS[type](itemsOf(type))}
            </Section>
          ))}
          {!hasAnyContent && (
            <div className="card p-10 text-center text-sm text-slate-500">
              {isOwner ? tx('Hồ sơ của bạn chưa có nội dung. Bấm "Bổ sung hồ sơ" để bắt đầu.') : tx('Ứng viên chưa cập nhật hồ sơ.')}
            </div>
          )}
        </div>

        {/* ── Cột phụ ─────────────────────────────────────── */}
        <aside className="space-y-5">
          {isOwner && <CompletenessCard checks={checks} onStartEdit={onStartEdit} />}
          {sideBlocks.map((type) => (
            <Section key={type} blockType={type} count={itemsOf(type).length}>
              {SIDE_RENDERERS[type](itemsOf(type))}
            </Section>
          ))}
        </aside>
      </div>
    </div>
  );
}

// Dùng chung với ProfileEditor (chế độ chỉnh sửa)
export {
  MAIN_BLOCKS, SIDE_BLOCKS, COMPLETENESS_CHECKS, CompletenessCard, normalizeSkillLevel, period, duration,
};
