import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, Search } from 'lucide-react';
import Button from '@/components/common/Button';
import { cn } from '@/utils/cn';
import { tx } from '@/i18n';

const POPULAR_KEYWORDS = ['Java', 'ReactJS', 'Data Analyst', 'DevOps', 'Accountant', 'Sales'];
const inputClass = 'w-full min-w-0 bg-transparent text-[15px] text-slate-900 placeholder-slate-400 focus:outline-none';

/** Ô tìm việc ở trang chủ. `split`: đặt trong nửa màn hình (trang của khách), từ khoá nằm riêng một dòng. */
export default function JobSearchForm({ split = false, className }) {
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
      className={cn('card gap-2 p-2 text-left', split ? 'grid sm:grid-cols-[1fr_auto]' : 'flex flex-col md:flex-row md:items-center', className)}
    >
      <label className={cn('flex flex-1 items-center gap-2.5 rounded-lg px-3 py-2 focus-within:bg-slate-50', split && 'sm:col-span-2')}>
        <Search className="h-[18px] w-[18px] shrink-0 text-slate-400" />
        <input type="text" placeholder={tx("Chức danh, kỹ năng hoặc công ty...")} value={params.keyword} onChange={set('keyword')} className={inputClass} />
      </label>
      <div className={split ? 'h-px bg-slate-200 sm:col-span-2' : 'hidden h-6 w-px bg-slate-200 md:block'} />
      <label className="flex flex-1 items-center gap-2.5 rounded-lg px-3 py-2 focus-within:bg-slate-50">
        <MapPin className="h-[18px] w-[18px] shrink-0 text-slate-400" />
        <input type="text" placeholder={tx("Địa điểm")} value={params.location} onChange={set('location')} className={inputClass} />
      </label>
      <Button type="submit" size="lg" className={split ? 'w-full sm:w-auto' : 'w-full md:w-auto'}>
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
