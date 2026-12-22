// src/pages/employer/CandidateProfileViewPage/index.jsx
import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2 } from 'lucide-react';
import employerService from '../../../features/employer/employerService';
import Toast from '../../../components/common/Toast';
import ProfileView from '../../../components/candidate-profile/view/ProfileView';
import { tx } from "@/i18n";

/**
 * Trang employer xem hồ sơ đầy đủ của 1 ứng viên (chỉ đọc), điều hướng tới
 * từ nút "Xem hồ sơ" trên CandidateSearchPage.
 * Dùng ProfileView (chế độ xem chung với trang hồ sơ của ứng viên) — chỉ hiện các mục
 * ứng viên đã bật và có dữ liệu.
 */
export default function CandidateProfileViewPage() {
  const { userId } = useParams();
  const navigate = useNavigate();

  const [profileData, setProfileData] = useState(null);
  const [layout, setLayout] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState({ type: null, message: '' });

  const fetchProfile = useCallback(async () => {
    if (!userId) return;
    try {
      setIsLoading(true);
      const res = await employerService.getCandidateFullProfile(userId);
      const data = res?.data || res; // tùy interceptor axios đã unwrap ApiResponse hay chưa
      setProfileData(data);
      setLayout([...(data?.layout || [])].sort((a, b) => a.position - b.position));
    } catch (error) {
      console.error(error);
      setStatusMsg({ type: 'error', message: tx("Không tải được hồ sơ ứng viên. Vui lòng thử lại.") });
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  return (
    <div className="w-full space-y-6 pb-12">
      {statusMsg.message && (
        <Toast
          type={statusMsg.type}
          message={statusMsg.message}
          onClose={() => setStatusMsg({ type: null, message: '' })}
        />
      )}

      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-brand-600 transition-colors"
      >
        {/* Trang mở được từ Tìm ứng viên lẫn chi tiết đơn: ghi chung "Quay lại" */}
        <ArrowLeft className="w-4 h-4" /> {tx("Quay lại")}
      </button>

      {isLoading ? (
        <div className="flex items-center justify-center py-24 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin mr-2" /> {tx("Đang tải hồ sơ...")}
        </div>
      ) : profileData ? (
        <ProfileView profileData={profileData} layout={layout} />
      ) : null}
    </div>
  );
}
