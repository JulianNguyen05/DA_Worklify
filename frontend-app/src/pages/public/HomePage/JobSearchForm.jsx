import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, Search } from 'lucide-react';
import Button from '@/components/common/Button';
import { cn } from '@/utils/cn';
import { tx } from '@/i18n';

const POPULAR_KEYWORDS = ['Java', 'ReactJS', 'Data Analyst', 'DevOps', 'Accountant', 'Sales'];
const inputClass = 'w-full min-w-0 bg-transparent text-[15px] text-slate-900 placeholder-slate-400 focus:outline-none';

/** Ô tìm việc ở trang chủ. */
export default function JobSearchForm({ className }) {
  const navigate = useNavigate();
  const [params, setParams] = useState({ keyword: '', location: '' });
  const set = (name) => (e) => setParams((p) => ({ ...p, [name]: e.target.value }));
  const submit = (e) => {
    e.preventDefault();
    navigate(`/jobs?${new URLSearchParams(params)}`);
  };

  return (
    <form
      onSubmit={submit}
      className={cn('flex flex-col gap-1 rounded-3xl border border-slate-300 bg-surface p-2 text-left shadow-raised sm:flex-row sm:items-center sm:rounded-full', className)}
    >
      <label className={"flex flex-1 items-center gap-2.5 rounded-full px-3 py-2 focus-within:bg-slate-50"}>
        <Search className="h-[18px] w-[18px] shrink-0 text-slate-400" />
        <input type="text" placeholder={tx("Chức danh, kỹ năng hoặc công ty...")} value={params.keyword} onChange={set('keyword')} className={inputClass} />
      </label>
      <div className={"hidden h-6 w-px bg-slate-200 sm:block"} />
      <label className="flex flex-1 items-center gap-2.5 rounded-full px-3 py-2 focus-within:bg-slate-50 sm:max-w-44">
        <MapPin className="h-[18px] w-[18px] shrink-0 text-slate-400" />
        <input type="text" placeholder={tx("Địa điểm")} value={params.location} onChange={set('location')} className={inputClass} />
      </label>
      <Button type="submit" size="lg" className={"w-full sm:w-auto"}>
        <Search className="h-4 w-4" /> {tx("Tìm kiếm")}
      </Button>
    </form>
  );
}

export function PopularKeywords({ className, chipClassName }) {
  const navigate = useNavigate();
  return (
    <div className={cn('flex flex-wrap items-center gap-2 text-sm', className)}>
      <span className="text-slate-400">{tx("Phổ biến:")}</span>
      {POPULAR_KEYWORDS.map((k) => (
        <button
          key={k}
          type="button"
          onClick={() => navigate(`/jobs?keyword=${encodeURIComponent(k)}`)}
          className={cn('rounded-full border px-3 py-1 transition-colors', chipClassName)}
        >
          {k}
        </button>
      ))}
    </div>
  );
}
