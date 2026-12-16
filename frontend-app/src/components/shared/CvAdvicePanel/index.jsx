import React, { useEffect, useState } from 'react';
import { ArrowRight, Check, Lightbulb, Loader2, ShieldCheck, Sparkles, TrendingUp } from 'lucide-react';

import matchingService, { getMatchingErrorMessage } from '../../../features/matching/matchingService';
import Button from '../../common/Button';
import { getMatchLevel } from '../MatchScore';
import { Link } from 'react-router-dom';
import { notifyPlanChanged } from '@/features/subscription/planMeta';
import { tx } from "@/i18n";

const SECTION_LABELS = { summary: tx("Giới thiệu bản thân"), experience: tx("Kinh nghiệm"), project: tx("Dự án") };

const suggestionKey = (s) => `${s.sectionType}:${s.sectionId ?? ''}`;

/**
 * Nội dung modal "Trợ lý AI sửa hồ sơ": gọi agent ngay khi mở, hiển thị điểm hiện tại -> dự kiến,
 * từng gợi ý (bản gốc / bản đề xuất / lý do) với nút Áp dụng, và lời khuyên về kỹ năng còn thiếu.
 */
export default function CvAdvicePanel({ jobId, onApplied }) {
  const [advice, setAdvice] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [needsUpgrade, setNeedsUpgrade] = useState(false);
  const [applied, setApplied] = useState({});      // key -> true
  const [applyingKey, setApplyingKey] = useState(null);
  const [applyError, setApplyError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      setIsLoading(true);
      setError('');
      try {
        const res = await matchingService.getAdviceForJob(jobId);
        if (!cancelled) setAdvice(res.data);
        notifyPlanChanged(); // cập nhật số lượt AI còn lại
      } catch (err) {
        if (!cancelled) {
          setError(getMatchingErrorMessage(err));
          setNeedsUpgrade(err?.response?.status === 402);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    run();
    return () => { cancelled = true; };
  }, [jobId]);

  const handleApply = async (s) => {
    const key = suggestionKey(s);
    setApplyingKey(key);
    setApplyError('');
    try {
      await matchingService.applySuggestion({ sectionType: s.sectionType, sectionId: s.sectionId, text: s.suggested });
      setApplied((prev) => ({ ...prev, [key]: true }));
      onApplied?.();
    } catch (err) {
      setApplyError(getMatchingErrorMessage(err));
    } finally {
      setApplyingKey(null);
    }
  };

  if (isLoading) {
    return (
      <div className="py-16 px-8 text-center">
        <Loader2 className="w-10 h-10 animate-spin text-brand-600 mx-auto mb-4" />
        <p className="font-semibold text-slate-800">{tx("AI đang đọc hồ sơ và soạn gợi ý...")}</p>
        <p className="text-sm text-slate-500 mt-1">{tx("Mô hình ngôn ngữ chạy trên máy chủ nội bộ nên có thể mất 1–2 phút.")}</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="m-5 flex flex-col gap-3 text-sm text-rose-700 bg-rose-50 border border-rose-100 rounded-lg p-4">
        <span>{error}</span>
        {needsUpgrade && (
          <Link to="/pricing" className="self-start rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700">
            {tx("Xem bảng giá")}
          </Link>
        )}
      </div>
    );
  }

  const current = getMatchLevel(advice.currentScore);
  const projected = getMatchLevel(advice.projectedScore);

  return (
    <div className="p-5 sm:p-6 space-y-6">
      {/* Điểm hiện tại -> dự kiến */}
      <div className="flex flex-wrap items-center gap-4 bg-gradient-to-r from-brand-50 to-surface border border-brand-100 rounded-xl p-4">
        <TrendingUp className="w-6 h-6 text-brand-600 shrink-0" />
        <div className="flex items-center gap-3 text-2xl font-bold tabular-nums">
          <span className={current.text}>{Math.round(advice.currentScore)}</span>
          <ArrowRight className="w-5 h-5 text-slate-400" />
          <span className={projected.text}>{Math.round(advice.projectedScore)}</span>
        </div>
        <p className="text-sm text-slate-600 flex-1 min-w-[200px]">
          {tx("Điểm phù hợp dự kiến nếu áp dụng mọi gợi ý bên dưới (đã được chấm lại bằng mô hình AI của Worklify).")}
        </p>
      </div>

      {/* Gợi ý viết lại */}
      <div className="space-y-4">
        <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-brand-600" /> {tx("Gợi ý viết lại (")}{advice.suggestions.length})
        </h4>

        {advice.suggestions.length === 0 && (
          <p className="text-sm text-slate-500">{tx("Hồ sơ của bạn đã khá sát yêu cầu, AI không có gợi ý viết lại nào đáng tin cậy.")}</p>
        )}
        {applyError && <p className="text-sm text-rose-600">{applyError}</p>}

        {advice.suggestions.map((s) => {
          const key = suggestionKey(s);
          const isApplied = applied[key];
          return (
            <div key={key} className="border border-slate-200 rounded-xl overflow-hidden shadow-xs">
              <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-slate-50 border-b border-slate-200">
                <div className="min-w-0">
                  <span className="text-xs font-semibold uppercase text-brand-600">{SECTION_LABELS[s.sectionType]}</span>
                  <p className="text-sm font-semibold text-slate-800 truncate">{s.title}</p>
                </div>
                {s.scoreGain > 0 && (
                  <span className="shrink-0 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-full px-2 py-0.5 tabular-nums">
                    +{s.scoreGain} {tx("điểm")}
                  </span>
                )}
              </div>
              <div className="grid md:grid-cols-2 gap-0 md:divide-x divide-slate-100">
                <div className="p-4">
                  <p className="text-xs font-semibold text-slate-400 mb-1">{tx("Hiện tại")}</p>
                  <p className="text-sm text-slate-500 whitespace-pre-line">{s.original?.trim() || tx("(đang để trống)")}</p>
                </div>
                <div className="p-4 bg-emerald-50/40">
                  <p className="text-xs font-semibold text-emerald-700 mb-1">{tx("AI đề xuất")}</p>
                  <p className="text-sm text-slate-800 whitespace-pre-line">{s.suggested}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-slate-100">
                <p className="text-xs text-slate-500 flex items-start gap-1.5 flex-1 min-w-[200px]">
                  <Lightbulb className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-500" /> {s.reason}
                </p>
                <Button
                  onClick={() => handleApply(s)}
                  isLoading={applyingKey === key}
                  disabled={isApplied || (applyingKey && applyingKey !== key)}
                  variant={isApplied ? 'secondary' : 'primary'}
                  size="sm"
                >
                  {isApplied ? <><Check className="w-3.5 h-3.5" /> {tx("Đã áp dụng")}</> : tx("Áp dụng vào hồ sơ")}
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Lời khuyên kỹ năng */}
      {advice.skillAdvice?.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Lightbulb className="w-4 h-4 text-amber-500" /> {tx("Về kỹ năng còn thiếu")}
          </h4>
          <ul className="space-y-1.5">
            {advice.skillAdvice.map((tip) => (
              <li key={tip} className="text-sm text-slate-700 flex gap-2">
                <span className="text-amber-500">•</span> {tip}
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-[11px] text-slate-400 flex items-start gap-1.5 border-t border-slate-100 pt-4">
        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
        <span>
          {tx("AI chỉ được diễn đạt lại thông tin có sẵn trong hồ sơ. Gợi ý tự thêm kỹ năng bạn chưa khai báo hoặc làm giảm điểm đã bị loại")}
          {advice.discardedSuggestions > 0 ? tx(" ({{v0}} gợi ý)", { v0: advice.discardedSuggestions }) : ''}{tx(". Hãy đọc kỹ trước khi áp dụng. Mô hình:")} {advice.llmModel}.
        </span>
      </p>
    </div>
  );
}
