// Lấy hồ sơ công ty của NTD đang đăng nhập cho trang đăng/sửa tin.
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2 } from 'lucide-react';
import employerService from '../../features/employer/employerService';
import { getSession } from '@/features/auth/session';
import { getFileUrl } from '@/utils/fileUrl';
import { tx } from '@/i18n';

export function useEmployerCompany() {
  const [state, setState] = useState({ company: null, loading: true, missing: false });

  useEffect(() => {
    let alive = true;
    const userId = getSession()?.userId;
    if (!userId) {
      setState({ company: null, loading: false, missing: true });
      return undefined;
    }
    employerService.getCompanyProfile(userId)
      .then((res) => {
        if (!alive) return;
        const p = res?.data;
        if (p?.id) {
          setState({
            company: {
              id: p.id,
              companyName: p.companyName || '',
              logoUrl: getFileUrl(p.logoUrl) || '',
              verificationStatus: p.verificationStatus,
            },
            loading: false,
            missing: false,
          });
        } else {
          setState({ company: null, loading: false, missing: true });
        }
      })
      .catch(() => alive && setState({ company: null, loading: false, missing: true }));
    return () => { alive = false; };
  }, []);

  return state;
}

export function MissingCompany() {
  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-14 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600">
        <Building2 className="h-6 w-6" />
      </span>
      <p className="font-semibold text-slate-900">{tx('Bạn cần tạo Hồ sơ Doanh nghiệp trước khi đăng tin!')}</p>
      <p className="max-w-sm text-sm text-slate-500">{tx('Hồ sơ công ty được admin duyệt xong thì bạn mới đăng tin tuyển dụng được.')}</p>
      <Link to="/employer/profile" className="mt-1 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
        {tx('Tạo hồ sơ doanh nghiệp')}
      </Link>
    </div>
  );
}

export function FormSkeleton() {
  return (
    <div className="grid animate-pulse items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-5">
        {[220, 260, 380].map((h) => <div key={h} className="card" style={{ height: h }} />)}
      </div>
      <div className="card hidden h-96 xl:block" />
    </div>
  );
}
