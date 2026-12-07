import React from 'react';
import { Link } from 'react-router-dom';
import Button from '../../../components/common/Button';
import { tx } from "@/i18n";

export default function NotFoundPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 px-4 text-center">
      <h1 className="text-9xl font-bold text-slate-200">404</h1>
      <p className="text-2xl font-bold text-slate-800 mt-4 tracking-tight">{tx("Ôi không! Không tìm thấy trang này.")}</p>
      <p className="text-slate-500 mt-2 mb-8">{tx("Trang bạn đang tìm kiếm có thể đã bị xóa hoặc đường dẫn không chính xác.")}</p>
      
      <Link to="/">
        <Button className="px-6 py-2">{tx("Quay lại Trang Chủ")}</Button>
      </Link>
    </div>
  );
}