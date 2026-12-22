import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Heart, Building2, MapPin, Loader2, AlertTriangle, RotateCw } from 'lucide-react';
import toast from 'react-hot-toast';
import Input from '../../../components/common/Input';
import Button from '../../../components/common/Button';
import EmptyState from '../../../components/common/EmptyState';
import employerService from '../../../features/employer/employerService';
import Pagination from '../../../components/common/Pagination';
import { isLoggedIn } from '@/features/auth/session';
import { CompanyLogo, addressCity } from '@/components/company/companyMeta';
import { tx } from "@/i18n";

const PAGE_SIZE = 12;

export default function CompanyListPage() {
  const [keyword, setKeyword] = useState('');
  const [query, setQuery] = useState(''); // từ khoá đã gửi lên server (trễ 300ms sau khi gõ)
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [companies, setCompanies] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [likingId, setLikingId] = useState(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const t = setTimeout(() => { setQuery(keyword.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [keyword]);

  // Tìm và phân trang ở server (trước đây chỉ tải 50 công ty đầu rồi lọc trên trình duyệt).
  // Trạng thái "đã thích" do backend tính theo người đang đăng nhập (token), không gửi userId.
  useEffect(() => {
    let cancelled = false;
    const fetchCompanies = async () => {
      setIsLoading(true);
      setLoadError(false);
      try {
        const res = await employerService.getAllCompanies(page - 1, PAGE_SIZE, query);
        if (cancelled) return;
        setCompanies(res.data?.content || []);
        setTotalPages(res.data?.totalPages || 0);
      } catch {
        // Lỗi tải khác với "không có kết quả": hiện thông báo lỗi kèm nút thử lại.
        if (!cancelled) { setCompanies([]); setTotalPages(0); setLoadError(true); }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    fetchCompanies();
    return () => { cancelled = true; };
  }, [page, query, reloadKey]);

  // Thích / bỏ thích: cập nhật số tim ngay, API lỗi thì trả lại như cũ.
  const handleLike = async (e, companyId) => {
    e.preventDefault(); // nút nằm trong thẻ Link, không chuyển trang khi bấm
    if (!isLoggedIn()) {
      navigate('/auth/login', { state: { from: location } });
      return;
    }
    if (likingId) return;
    const toggle = (list) => list.map((c) => (c.id !== companyId ? c : {
      ...c,
      isLiked: !c.isLiked,
      likeCount: Math.max(0, (c.likeCount || 0) + (c.isLiked ? -1 : 1)),
    }));
    setLikingId(companyId);
    setCompanies(toggle);
    try {
      await employerService.likeCompany(companyId);
    } catch {
      setCompanies(toggle);
      toast.error(tx("Không thực hiện được, thử lại."));
    } finally {
      setLikingId(null);
    }
  };

  return (
    <div className="bg-slate-50 min-h-screen pb-16">
      <div className="max-w-6xl mx-auto py-12 px-4 space-y-10">
        
        {/* Header Section */}
        <div className="text-center space-y-4">
          <h1 className="text-4xl font-bold text-slate-900 tracking-tight">{tx("Khám phá doanh nghiệp")}</h1>
          <p className="text-lg text-slate-600 max-w-2xl mx-auto">{tx("Tìm hiểu văn hóa công ty, môi trường làm việc và các cơ hội nghề nghiệp hấp dẫn nhất.")}</p>
          
          <div className="max-w-xl mx-auto mt-8 relative">
            <Input 
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder={tx("Tìm kiếm tên công ty...")} 
              className="py-3 px-5 shadow-sm rounded-xl text-lg"
            />
          </div>
        </div>

        {/* Danh sách Công ty */}
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-4 text-brand-600">
             <Loader2 className="w-10 h-10 animate-spin" />
             <p className="font-medium text-slate-500">{tx("Đang tải danh sách doanh nghiệp...")}</p>
          </div>
        ) : loadError ? (
          <EmptyState
            icon={AlertTriangle}
            tone="danger"
            title={tx("Không tải được danh sách doanh nghiệp")}
            description={tx("Kết nối tới máy chủ bị gián đoạn. Vui lòng thử lại.")}
            action={<Button variant="outline" onClick={() => setReloadKey((k) => k + 1)}><RotateCw className="h-4 w-4" />{tx("Thử lại")}</Button>}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {companies.map(company => (
              <Link 
                key={company.id} 
                to={`/companies/${company.id}`} 
                className="card p-6 hover:shadow-xl hover:-translate-y-1 transition-all group flex flex-col h-full relative overflow-hidden"
              >
                {/* Nút Like góc phải trên */}
                <button
                  type="button"
                  onClick={(e) => handleLike(e, company.id)}
                  disabled={likingId === company.id}
                  aria-pressed={!!company.isLiked}
                  aria-label={company.isLiked ? tx("Bỏ thích") : tx("Thích công ty")}
                  className="absolute top-6 right-6 flex items-center gap-1.5 bg-slate-50 hover:bg-rose-50 px-2.5 py-1.5 rounded-full border border-slate-100 transition-colors z-10"
                >
                  <Heart 
                    className={`w-4 h-4 ${company.isLiked ? 'fill-rose-500 text-rose-500' : 'text-slate-400 group-hover:text-rose-500'}`} 
                  />
                  <span className={`text-xs font-bold ${company.isLiked ? 'text-rose-600' : 'text-slate-500'}`}>
                    {company.likeCount || 0}
                  </span>
                </button>

                <div className="flex-grow">
                  <CompanyLogo company={company} className="mb-5 h-20 w-20 border-0" textClassName="text-3xl" />

                  {/* Tên công ty */}
                  <h3 className="text-xl font-bold text-slate-900 mb-2 group-hover:text-brand-700 transition-colors line-clamp-1">
                    {company.companyName}
                  </h3>
                  
                  {/* Lĩnh vực & nơi đặt trụ sở: chỉ hiện khi công ty đã khai */}
                  {(company.industry || company.address) && (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500 mb-6">
                      {company.industry && (
                        <span className="flex min-w-0 items-center gap-1"><Building2 className="w-4 h-4 shrink-0" /><span className="truncate">{company.industry}</span></span>
                      )}
                      {company.address && (
                        <span className="flex min-w-0 items-center gap-1"><MapPin className="w-4 h-4 shrink-0" /><span className="truncate">{addressCity(company.address)}</span></span>
                      )}
                    </div>
                  )}
                </div>
                
                {/* Số việc làm đang tuyển */}
                <div className="pt-4 border-t border-slate-100 mt-auto">
                  {company.activeJobsCount > 0 ? (
                    <div className="text-sm font-bold text-brand-600 flex justify-between items-center">
                      <span>{tx("{{count}} việc làm đang tuyển", { count: company.activeJobsCount })}</span>
                      <span>&rarr;</span>
                    </div>
                  ) : (
                    <div className="text-sm font-medium text-slate-400">{tx("Chưa có tin tuyển dụng")}</div>
                  )}
                </div>
              </Link>
            ))}

            {companies.length === 0 && (
              <div className="col-span-full py-16 text-center text-slate-500">
                {query
                  ? <>{tx("Không tìm thấy doanh nghiệp nào phù hợp với từ khóa \"")}{query}".</>
                  : tx("Chưa có doanh nghiệp nào.")}
              </div>
            )}
          </div>
        )}

        {!isLoading && !loadError && totalPages > 1 && (
          <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} className="justify-center" />
        )}
      </div>
    </div>
  );
}
