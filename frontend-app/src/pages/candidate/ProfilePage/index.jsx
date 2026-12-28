// src/pages/candidate/ProfilePage/index.jsx
import React, { useState, useEffect, useCallback } from 'react';
import Toast from '../../../components/common/Toast';
import candidateService from '../../../features/candidate/candidateService';
import authService from '../../../features/auth/authService';
import { LoadingSpinner } from '../../../components/shared/cvProfileShared';
import ProfileView from '../../../components/candidate-profile/view/ProfileView';
import ProfileEditor from '../../../components/candidate-profile/view/ProfileEditor';
import { Pencil, Check, Lightbulb } from 'lucide-react';
import MySuggestionsModal from '../../../components/candidate-profile/shared/MySuggestionsModal';
import PageHeader from '@/components/common/PageHeader';
import { buttonClasses } from '@/components/common/Button';
import { tx } from "@/i18n";

const ProfilePage = () => {
  const userId = authService.getCurrentUser()?.userId;

  const [profileData, setProfileData] = useState(null);
  const [layout, setLayout] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [toast, setToast] = useState({ show: false, message: '', type: 'info' });
  const [isSuggestionsOpen, setIsSuggestionsOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false); // false = xem (ProfileView), true = sửa trực tiếp + kéo thả mục trong cột (ProfileEditor)

  const showToast = useCallback(({ type, message }) => setToast({ show: true, type, message }), []);

  // ─── Tải dữ liệu (dùng lại cho lần đầu + mỗi khi 1 field trong card được lưu) ─
  const fetchFullProfile = useCallback(async () => {
    if (!userId) return;
    try {
      const res = await candidateService.getFullProfile(userId);
      const data = res?.data;
      setProfileData(data);
      setLayout([...(data?.layout || [])].sort((a, b) => a.position - b.position));
    } catch (error) {
      showToast({ type: 'error', message: tx("Không tải được dữ liệu hồ sơ, vui lòng thử lại.") });
    }
  }, [userId, showToast]);

  useEffect(() => {
    if (!userId) { setIsLoading(false); return; }
    fetchFullProfile().finally(() => setIsLoading(false));
  }, [userId, fetchFullProfile]);

  // ─── Kéo-thả đổi vị trí block ───────────────────────────────────────
  const handleReorder = useCallback(async (newLayout) => {
    const previous = layout;
    setLayout(newLayout);
    try {
      const items = newLayout.map((l) => ({ blockType: l.blockType, position: l.position }));
      await candidateService.reorderProfileLayout(userId, items);
    } catch (error) {
      setLayout(previous);
      showToast({ type: 'error', message: tx("Không lưu được thứ tự mới, vui lòng thử lại.") });
    }
  }, [layout, userId, showToast]);

  // ─── Ẩn/hiện 1 block ────────────────────────────────────────────────
  const handleToggleVisibility = useCallback(async (blockType, nextVisible) => {
    const previous = layout;
    setLayout((prev) => prev.map((l) => (l.blockType === blockType ? { ...l, visible: nextVisible } : l)));
    try {
      await candidateService.toggleBlockVisibility(userId, blockType, nextVisible);
    } catch (error) {
      setLayout(previous);
      showToast({ type: 'error', message: tx("Không cập nhật được trạng thái hiển thị.") });
    }
  }, [layout, userId, showToast]);

  if (isLoading) return <LoadingSpinner text={tx("Đang tải hồ sơ...")} />;

  return (
    <div className="page-container py-8">
      <PageHeader
        title={isEditMode ? tx("Đang chỉnh sửa hồ sơ") : tx("Hồ sơ của tôi")}
        description={tx("Nhà tuyển dụng và AI chấm điểm đều đọc hồ sơ này.")}
        overlap
        actions={
          <>
            <button type="button" onClick={() => setIsSuggestionsOpen(true)} className={buttonClasses({ variant: 'outline' })}>
              <Lightbulb className="h-4 w-4" /> {tx("Đề xuất của tôi")}
            </button>
            <button type="button" onClick={() => setIsEditMode((prev) => !prev)} className={buttonClasses()}>
              {isEditMode
                ? <><Check className="h-4 w-4" /> {tx("Xong")}</>
                : <><Pencil className="h-4 w-4" /> {tx("Chỉnh sửa hồ sơ")}</>}
            </button>
          </>
        }
      />

      <MySuggestionsModal
        isOpen={isSuggestionsOpen}
        onClose={() => setIsSuggestionsOpen(false)}
        userId={userId}
      />

      {toast.show && (
        <div className="fixed right-4 top-20 z-50">
          <Toast type={toast.type} message={toast.message} onClose={() => setToast({ show: false })} />
        </div>
      )}

      {!profileData ? (
        <div className="h-full min-h-[60vh] flex items-center justify-center text-slate-500">
          {tx("Không tải được dữ liệu hồ sơ, vui lòng thử lại.")}
        </div>
      ) : isEditMode ? (
        <ProfileEditor
          profileData={profileData}
          layout={layout}
          userId={userId}
          onReorder={handleReorder}
          onToggleVisibility={handleToggleVisibility}
          onSaved={fetchFullProfile}
          onToast={showToast}
        />
      ) : (
        <ProfileView
          profileData={profileData}
          layout={layout}
          isOwner
          onStartEdit={() => setIsEditMode(true)}
        />
      )}
    </div>
  );
};

export default ProfilePage;
