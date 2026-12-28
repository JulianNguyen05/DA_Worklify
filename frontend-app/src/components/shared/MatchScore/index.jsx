import React from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { tx, lang } from "@/i18n";

// Câu giải thích do backend-ml dựng theo mẫu cố định (scorer.py, _explain) bằng tiếng Việt; giao diện tiếng Anh đổi theo mẫu đó.
const EXPLANATION_EN = [
  [/Mức độ phù hợp cao \(([\d.]+)\/100\)\./, 'High match ($1/100).'],
  [/Mức độ phù hợp trung bình \(([\d.]+)\/100\)\./, 'Fair match ($1/100).'],
  [/Mức độ phù hợp thấp \(([\d.]+)\/100\)\./, 'Low match ($1/100).'],
  [/CV đáp ứng (\d+)\/(\d+) yêu cầu kỹ năng của JD\./, 'The CV meets $1 of $2 skill requirements.'],
  [/ và (\d+) kỹ năng khác\./, ' and $1 more.'],
  [/Còn thiếu: /, 'Missing: '],
  [/Kinh nghiệm ([\d.]+) năm, đạt yêu cầu tối thiểu ([\d.]+) năm\./, '$1 years of experience, meeting the $2-year minimum.'],
  [/Kinh nghiệm ([\d.]+) năm, chưa đạt yêu cầu tối thiểu ([\d.]+) năm\./, '$1 years of experience, below the $2-year minimum.'],
];

export const explanationText = (text, language = lang) =>
  (language === 'en' ? EXPLANATION_EN.reduce((out, [pattern, en]) => out.replace(pattern, en), text || '') : text);

// Mức điểm -> màu và nhãn, dùng chung cho badge và thẻ chi tiết
export const getMatchLevel = (score) => {
  if (score >= 75) return { label: tx("Phù hợp cao"), text: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200', bar: 'bg-emerald-500', ring: '#10b981' };
  if (score >= 50) return { label: tx("Phù hợp trung bình"), text: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200', bar: 'bg-amber-500', ring: '#f59e0b' };
  return { label: tx("Phù hợp thấp"), text: 'text-rose-700', bg: 'bg-rose-50', border: 'border-rose-200', bar: 'bg-rose-500', ring: '#f43f5e' };
};

/** Nhãn điểm nhỏ gọn, dùng trong bảng danh sách. */
export function MatchScoreBadge({ score, onClick, title }) {
  const level = getMatchLevel(score);
  const Tag = onClick ? 'button' : 'span';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      title={title}
      className={`inline-flex items-center gap-0.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums transition ${level.bg} ${level.text} ${level.border} ${onClick ? 'cursor-pointer hover:shadow-xs hover:brightness-95' : ''}`}
    >
      {Math.round(score)}<span className="font-medium opacity-70">/100</span>
    </Tag>
  );
}

function ScoreRing({ score, size = 88 }) {
  const level = getMatchLevel(score);
  const stroke = 8;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - Math.max(0, Math.min(100, score)) / 100);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} style={{ stroke: "var(--color-slate-200)" }} strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2} cy={size / 2} r={radius} stroke={level.ring} strokeWidth={stroke} fill="none"
          strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round"
          className="ring-in" style={{ '--ring-length': circumference }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-bold text-slate-900 tabular-nums leading-none">{Math.round(score)}</span>
        <span className="text-[11px] text-slate-500">/100</span>
      </div>
    </div>
  );
}

const BREAKDOWN_LABELS = [
  ['semantic', tx("Nội dung tương đồng")],
  ['skills', tx("Kỹ năng yêu cầu")],
  ['experience', tx("Kinh nghiệm")],
];

/** Thẻ chi tiết: điểm tổng, điểm thành phần, kỹ năng khớp/còn thiếu, giải thích. */
export function MatchScoreCard({ match, compact = false }) {
  if (!match) return null;
  const level = getMatchLevel(match.score);
  const matched = match.matchedSkills || [];
  const missing = match.missingSkills || [];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <ScoreRing score={match.score} size={compact ? 72 : 88} />
        <div className="min-w-0">
          <p className={`text-sm font-semibold ${level.text}`}>{level.label}</p>
          <p className="text-sm text-slate-600 leading-snug mt-1">{explanationText(match.explanation)}</p>
        </div>
      </div>

      <div className="space-y-2">
        {BREAKDOWN_LABELS.map(([key, label]) => {
          const value = match.breakdown?.[key];
          return (
            <div key={key}>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-600">{label}</span>
                <span className="font-semibold text-slate-800 tabular-nums">
                  {value == null ? tx("Không áp dụng") : `${Math.round(value)}%`}
                </span>
              </div>
              <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div className={`h-full bar-in rounded-full ${value == null ? '' : getMatchLevel(value).bar}`} style={{ width: `${value ?? 0}%` }} />
              </div>
            </div>
          );
        })}
      </div>

      {(matched.length > 0 || missing.length > 0) && (
        <div className="space-y-2">
          {matched.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {matched.map((skill) => (
                <span key={`m-${skill}`} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-xs font-medium border border-emerald-100">
                  <CheckCircle2 className="w-3 h-3" /> {skill}
                </span>
              ))}
            </div>
          )}
          {missing.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {missing.map((skill) => (
                <span key={`x-${skill}`} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 text-xs font-medium border border-rose-100">
                  <XCircle className="w-3 h-3" /> {skill}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      <p className="text-[11px] text-slate-400">
        {tx("Điểm do AI ước lượng từ hồ sơ online, chỉ mang tính tham khảo.")}
      </p>
    </div>
  );
}
